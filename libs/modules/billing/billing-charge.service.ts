import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Transaction } from '@/libs/schemas/transaction.schema';
import { CreditsService } from './credits.service';
import { BillingConfigService } from './billing-config.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { TransactionType } from '@/libs/common/enums/transaction-type.enum';
import { CallDirection } from '@/libs/common/enums/call-direction.enum';

@Injectable()
export class BillingChargeService {
  private readonly LOG_CONTEXT = 'BillingChargeService';

  constructor(
    @InjectModel(Transaction.name)
    private readonly transactionModel: Model<Transaction>,
    private readonly creditsService: CreditsService,
    private readonly billingConfig: BillingConfigService,
    private readonly logger: LoggerService,
  ) {}

  async chargeForCall(params: {
    adminId: string;
    callLegId: string;
    callSessionId: string;
    direction: CallDirection;
    durationSeconds: number;
    phoneNumber: string;
  }): Promise<{ charged: boolean; amount?: number; serviceDisabled?: boolean }> {
    const billedMinutes = this.billingConfig.ceilMinutes(params.durationSeconds);
    const costPerMinute = params.direction === CallDirection.INBOUND
      ? this.billingConfig.inboundCallCostPerMinute
      : this.billingConfig.outboundCallCostPerMinute;
    const amount = billedMinutes * costPerMinute;

    try {
      const result = await this.creditsService.deductCredits({
        adminId: params.adminId,
        amount,
        type: TransactionType.CALL_CHARGE,
        description: `${params.direction} call: ${billedMinutes} min × $${costPerMinute} = $${amount.toFixed(4)}`,
        metadata: {
          callLegId: params.callLegId,
          callSessionId: params.callSessionId,
          direction: params.direction,
          durationSeconds: params.durationSeconds,
          billedMinutes,
          phoneNumber: params.phoneNumber,
        },
      });

      return { charged: true, amount, serviceDisabled: result.serviceDisabled };
    } catch (error: any) {
      if (error?.code === 11000) {
        this.logger.log(
          `Call already charged for leg ${params.callLegId}, skipping duplicate`,
          this.LOG_CONTEXT,
        );
        return { charged: false };
      }
      this.logger.error(
        `Failed to charge for call ${params.callLegId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw error;
    }
  }

  async chargeForRecording(params: {
    adminId: string;
    callLegId: string;
    durationSeconds: number;
  }): Promise<{ charged: boolean; amount?: number }> {
    const dedupKey = `${params.callLegId}_recording`;
    const billedMinutes = this.billingConfig.ceilMinutes(params.durationSeconds);
    const amount = billedMinutes * this.billingConfig.recordingCostPerMinute;

    try {
      await this.creditsService.deductCredits({
        adminId: params.adminId,
        amount,
        type: TransactionType.RECORDING_CHARGE,
        description: `Voice recording: ${billedMinutes} min × $${this.billingConfig.recordingCostPerMinute} = $${amount.toFixed(4)}`,
        metadata: {
          callLegId: dedupKey,
          durationSeconds: params.durationSeconds,
          billedMinutes,
        },
      });

      return { charged: true, amount };
    } catch (error: any) {
      if (error?.code === 11000) {
        return { charged: false };
      }
      throw error;
    }
  }

  async chargeForMessage(params: {
    adminId: string;
    direction: 'inbound' | 'outbound';
    messageId?: string;
    phoneNumber: string;
  }): Promise<{ charged: boolean; amount?: number; serviceDisabled?: boolean }> {
    const amount = params.direction === 'inbound'
      ? this.billingConfig.inboundMessageCost
      : this.billingConfig.outboundMessageCost;

    const result = await this.creditsService.deductCredits({
      adminId: params.adminId,
      amount,
      type: TransactionType.MESSAGE_CHARGE,
      description: `${params.direction} message: $${amount}`,
      metadata: {
        direction: params.direction,
        messageId: params.messageId,
        phoneNumber: params.phoneNumber,
      },
    });

    return { charged: true, amount, serviceDisabled: result.serviceDisabled };
  }
}
