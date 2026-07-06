import {
  BadRequestException,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AdminCredits } from '@/libs/schemas/admin-credits.schema';
import { Transaction } from '@/libs/schemas/transaction.schema';
import { CreditBucket } from '@/libs/common/enums/credit-bucket.enum';
import { TransactionType } from '@/libs/common/enums/transaction-type.enum';
import { BillingConfigService } from './billing-config.service';
import { SipConnectionGateService } from './sip-connection-gate.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@Injectable()
export class CreditsService {
  private readonly LOG_CONTEXT = 'CreditsService';

  constructor(
    @InjectModel(AdminCredits.name)
    private readonly adminCreditsModel: Model<AdminCredits>,
    @InjectModel(Transaction.name)
    private readonly transactionModel: Model<Transaction>,
    private readonly billingConfig: BillingConfigService,
    private readonly sipGate: SipConnectionGateService,
    private readonly logger: LoggerService,
  ) {}

  async getAdminCredits(adminId: string): Promise<AdminCredits> {
    let credits = await this.adminCreditsModel.findOne({
      adminId: new Types.ObjectId(adminId),
    });

    if (!credits) {
      credits = await this.adminCreditsModel.create({
        adminId: new Types.ObjectId(adminId),
        planCredits: 0,
        walletCredits: 0,
        activeBucket: CreditBucket.NONE,
        serviceEnabled: false,
      });
    }

    return credits;
  }

  async getWalletBalance(adminId: string): Promise<number> {
    const credits = await this.getAdminCredits(adminId);
    return parseFloat(credits.walletCredits.toString());
  }

  async getServiceStatus(adminId: string): Promise<{
    serviceEnabled: boolean;
    activeBucket: CreditBucket;
    warningLevel: 'green' | 'yellow' | 'red';
    walletBalance: number;
  }> {
    const credits = await this.getAdminCredits(adminId);
    const walletBalance = parseFloat(credits.walletCredits.toString());

    let warningLevel: 'green' | 'yellow' | 'red' = 'green';
    if (!credits.serviceEnabled) {
      warningLevel = 'red';
    } else {
      const activeBalance = credits.activeBucket === CreditBucket.PLAN
        ? parseFloat(credits.planCredits.toString())
        : credits.activeBucket === CreditBucket.WALLET
          ? walletBalance
          : 0;

      if (activeBalance < this.billingConfig.serviceCutoff) {
        warningLevel = 'red';
      } else if (activeBalance < this.billingConfig.lowBalanceWarning) {
        warningLevel = 'yellow';
      }
    }

    return {
      serviceEnabled: credits.serviceEnabled,
      activeBucket: credits.activeBucket,
      warningLevel,
      walletBalance,
    };
  }

  async allocatePlanCredits(adminId: string, planPrice: number, maxPhoneNumbers: number): Promise<void> {
    const allocation = this.billingConfig.calculatePlanAllocation(planPrice, maxPhoneNumbers);
    const adminOid = new Types.ObjectId(adminId);

    await this.adminCreditsModel.findOneAndUpdate(
      { adminId: adminOid },
      {
        $set: {
          planCredits: allocation,
          activeBucket: CreditBucket.PLAN,
          serviceEnabled: true,
        },
      },
      { upsert: true, new: true },
    );

    await this.transactionModel.create({
      adminId: adminOid,
      type: TransactionType.PLAN_ALLOCATION,
      bucket: CreditBucket.PLAN,
      amount: allocation,
      balanceAfter: allocation,
      description: `Plan credit allocation: $${planPrice} - ${maxPhoneNumbers} × $${this.billingConfig.perNumberMonthlyCost} phone/messaging costs`,
    });

    await this.sipGate.enableForAdmin(adminId);

    this.logger.log(
      `Allocated $${allocation} plan credits for admin ${adminId}`,
      this.LOG_CONTEXT,
    );
  }

  async resetAndReallocatePlanCredits(adminId: string, planPrice: number, maxPhoneNumbers: number): Promise<void> {
    const adminOid = new Types.ObjectId(adminId);

    const currentCredits = await this.getAdminCredits(adminId);
    const oldPlanBalance = parseFloat(currentCredits.planCredits.toString());

    await this.transactionModel.create({
      adminId: adminOid,
      type: TransactionType.PLAN_RESET,
      bucket: CreditBucket.PLAN,
      amount: -oldPlanBalance,
      balanceAfter: 0,
      description: `Plan credits reset on renewal (discarded $${oldPlanBalance.toFixed(4)})`,
    });

    await this.allocatePlanCredits(adminId, planPrice, maxPhoneNumbers);
  }

  async addWalletCredits(adminId: string, amount: number, stripeChargeId?: string): Promise<void> {
    const adminOid = new Types.ObjectId(adminId);

    const result = await this.adminCreditsModel.findOneAndUpdate(
      { adminId: adminOid },
      { $inc: { walletCredits: amount } },
      { new: true, upsert: true },
    );

    const newBalance = parseFloat(result.walletCredits.toString());

    await this.transactionModel.create({
      adminId: adminOid,
      type: TransactionType.TOPUP,
      bucket: CreditBucket.WALLET,
      amount,
      balanceAfter: newBalance,
      description: `Wallet top-up: $${amount.toFixed(2)}`,
      metadata: stripeChargeId ? { stripeChargeId } : undefined,
    });

    this.logger.log(
      `Added $${amount} wallet credits for admin ${adminId}. New balance: $${newBalance}`,
      this.LOG_CONTEXT,
    );
  }

  async enableWalletUsage(adminId: string): Promise<void> {
    const credits = await this.getAdminCredits(adminId);
    const walletBalance = parseFloat(credits.walletCredits.toString());

    if (walletBalance < this.billingConfig.serviceCutoff) {
      throw new BadRequestException({
        message: `Insufficient wallet balance. Minimum $${this.billingConfig.serviceCutoff} required. Current balance: $${walletBalance.toFixed(2)}`,
      });
    }

    await this.adminCreditsModel.updateOne(
      { adminId: new Types.ObjectId(adminId) },
      {
        $set: {
          activeBucket: CreditBucket.WALLET,
          serviceEnabled: true,
        },
      },
    );

    await this.transactionModel.create({
      adminId: new Types.ObjectId(adminId),
      type: TransactionType.SERVICE_ENABLED,
      bucket: CreditBucket.WALLET,
      amount: 0,
      balanceAfter: walletBalance,
      description: 'Wallet usage enabled by admin',
    });

    await this.sipGate.enableForAdmin(adminId);
  }

  async deductCredits(params: {
    adminId: string;
    amount: number;
    type: TransactionType;
    description: string;
    metadata?: Record<string, any>;
  }): Promise<{ balanceAfter: number; serviceDisabled: boolean }> {
    const adminOid = new Types.ObjectId(params.adminId);

    let result = await this.adminCreditsModel.findOneAndUpdate(
      { adminId: adminOid, serviceEnabled: true, activeBucket: CreditBucket.PLAN },
      { $inc: { planCredits: -params.amount } },
      { new: true },
    );

    let bucketField: 'planCredits' | 'walletCredits' = 'planCredits';

    if (!result) {
      result = await this.adminCreditsModel.findOneAndUpdate(
        { adminId: adminOid, serviceEnabled: true, activeBucket: CreditBucket.WALLET },
        { $inc: { walletCredits: -params.amount } },
        { new: true },
      );
      bucketField = 'walletCredits';
    }

    if (!result) {
      throw new ForbiddenException({
        message: 'Services are disabled. Please top up your wallet to continue.',
      });
    }

    const balanceAfter = parseFloat(
      bucketField === 'planCredits'
        ? result.planCredits.toString()
        : result.walletCredits.toString(),
    );

    const bucket = bucketField === 'planCredits' ? CreditBucket.PLAN : CreditBucket.WALLET;

    await this.transactionModel.create({
      adminId: adminOid,
      type: params.type,
      bucket,
      amount: -params.amount,
      balanceAfter,
      description: params.description,
      metadata: params.metadata,
    });

    let serviceDisabled = false;
    if (balanceAfter < this.billingConfig.serviceCutoff) {
      await this.adminCreditsModel.updateOne(
        { adminId: adminOid },
        {
          $set: {
            activeBucket: CreditBucket.NONE,
            serviceEnabled: false,
          },
        },
      );

      await this.transactionModel.create({
        adminId: adminOid,
        type: TransactionType.SERVICE_DISABLED,
        bucket,
        amount: 0,
        balanceAfter,
        description: `Service disabled: ${bucket} credits below $${this.billingConfig.serviceCutoff} threshold (balance: $${balanceAfter.toFixed(4)})`,
      });

      await this.sipGate.disableForAdmin(params.adminId);

      serviceDisabled = true;
      this.logger.warn(
        `Service disabled for admin ${params.adminId}: balance $${balanceAfter.toFixed(4)}`,
        this.LOG_CONTEXT,
      );
    }

    return { balanceAfter, serviceDisabled };
  }

  async isServiceEnabled(adminId: string): Promise<boolean> {
    const credits = await this.adminCreditsModel.findOne(
      { adminId: new Types.ObjectId(adminId) },
      { serviceEnabled: 1 },
    );
    return credits?.serviceEnabled ?? false;
  }

  async disableService(adminId: string): Promise<void> {
    await this.adminCreditsModel.updateOne(
      { adminId: new Types.ObjectId(adminId) },
      {
        $set: {
          activeBucket: CreditBucket.NONE,
          serviceEnabled: false,
        },
      },
    );
    await this.sipGate.disableForAdmin(adminId);
  }

  async getWalletTransactions(adminId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    return this.transactionModel
      .find({
        adminId: new Types.ObjectId(adminId),
        bucket: CreditBucket.WALLET,
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
  }

  async getAllTransactions(adminId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    return this.transactionModel
      .find({ adminId: new Types.ObjectId(adminId) })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
  }
}
