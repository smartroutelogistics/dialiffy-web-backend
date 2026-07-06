import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaymentMethod } from '@/libs/schemas/payment-method.schema';
import { Subscription } from '@/libs/schemas/subscription.schema';
import { StripeService } from './stripe.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@Injectable()
export class PaymentMethodService {
  private readonly LOG_CONTEXT = 'PaymentMethodService';

  constructor(
    @InjectModel(PaymentMethod.name)
    private readonly paymentMethodModel: Model<PaymentMethod>,
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<Subscription>,
    private readonly stripeService: StripeService,
    private readonly logger: LoggerService,
  ) {}

  async getPaymentMethods(adminId: string) {
    return this.paymentMethodModel
      .find({ adminId: new Types.ObjectId(adminId) })
      .sort({ isDefault: -1, createdAt: -1 });
  }

  async createSetupIntent(adminId: string) {
    const subscription = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
    });

    if (!subscription?.stripeCustomerId) {
      throw new BadRequestException({
        message: 'You must have an active subscription before adding a payment method',
      });
    }

    const setupIntent = await this.stripeService.createSetupIntent(
      subscription.stripeCustomerId,
    );

    return { clientSecret: setupIntent.client_secret };
  }

  async savePaymentMethod(adminId: string, stripePaymentMethodId: string) {
    const subscription = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
    });

    if (!subscription?.stripeCustomerId) {
      throw new BadRequestException({
        message: 'No Stripe customer found',
      });
    }

    await this.stripeService.attachPaymentMethod(
      stripePaymentMethodId,
      subscription.stripeCustomerId,
    );

    const pm = await this.stripeService.getPaymentMethod(stripePaymentMethodId);

    if (!pm.card) {
      throw new BadRequestException({ message: 'Only card payment methods are supported' });
    }

    const existingCount = await this.paymentMethodModel.countDocuments({
      adminId: new Types.ObjectId(adminId),
    });

    const isDefault = existingCount === 0;

    const saved = await this.paymentMethodModel.create({
      adminId: new Types.ObjectId(adminId),
      stripePaymentMethodId,
      brand: pm.card.brand,
      last4: pm.card.last4,
      expMonth: pm.card.exp_month,
      expYear: pm.card.exp_year,
      isDefault,
    });

    if (isDefault) {
      await this.stripeService.setDefaultPaymentMethod(
        subscription.stripeCustomerId,
        stripePaymentMethodId,
      );
    }

    return saved;
  }

  async deletePaymentMethod(adminId: string, paymentMethodId: string) {
    const pm = await this.paymentMethodModel.findOne({
      _id: new Types.ObjectId(paymentMethodId),
      adminId: new Types.ObjectId(adminId),
    });

    if (!pm) {
      throw new NotFoundException({ message: 'Payment method not found' });
    }

    if (pm.isDefault) {
      throw new BadRequestException({
        message: 'Cannot delete default payment method. Set another card as default first.',
      });
    }

    await this.stripeService.detachPaymentMethod(pm.stripePaymentMethodId);
    await this.paymentMethodModel.deleteOne({ _id: pm._id });

    return { message: 'Payment method removed' };
  }

  async setDefault(adminId: string, paymentMethodId: string) {
    const pm = await this.paymentMethodModel.findOne({
      _id: new Types.ObjectId(paymentMethodId),
      adminId: new Types.ObjectId(adminId),
    });

    if (!pm) {
      throw new NotFoundException({ message: 'Payment method not found' });
    }

    const subscription = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
    });

    await this.paymentMethodModel.updateMany(
      { adminId: new Types.ObjectId(adminId) },
      { $set: { isDefault: false } },
    );

    pm.isDefault = true;
    await pm.save();

    if (subscription?.stripeCustomerId) {
      await this.stripeService.setDefaultPaymentMethod(
        subscription.stripeCustomerId,
        pm.stripePaymentMethodId,
      );
    }

    return pm;
  }

  async getDefaultPaymentMethod(adminId: string): Promise<PaymentMethod | null> {
    return this.paymentMethodModel.findOne({
      adminId: new Types.ObjectId(adminId),
      isDefault: true,
    });
  }
}
