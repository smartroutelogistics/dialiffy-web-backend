import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Subscription } from '@/libs/schemas/subscription.schema';
import { StripeService } from './stripe.service';
import { CreditsService } from './credits.service';
import { PaymentMethodService } from './payment-method.service';
import { BillingConfigService } from './billing-config.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class TopupService {
  private readonly LOG_CONTEXT = 'TopupService';

  constructor(
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<Subscription>,
    private readonly stripeService: StripeService,
    private readonly creditsService: CreditsService,
    private readonly paymentMethodService: PaymentMethodService,
    private readonly billingConfig: BillingConfigService,
    private readonly configService: ConfigService<TAllConfig>,
    private readonly logger: LoggerService,
  ) {}

  async createTopup(adminId: string, amount: number, useDefaultCard: boolean) {
    if (amount < this.billingConfig.minimumTopupAmount) {
      throw new BadRequestException({
        message: `Minimum top-up amount is $${this.billingConfig.minimumTopupAmount}`,
      });
    }

    const subscription = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
    });

    if (!subscription?.stripeCustomerId) {
      throw new BadRequestException({
        message: 'You must have an active subscription before topping up',
      });
    }

    const amountInCents = Math.round(amount * 100);

    if (useDefaultCard) {
      const defaultPm = await this.paymentMethodService.getDefaultPaymentMethod(adminId);
      if (!defaultPm) {
        throw new BadRequestException({
          message: 'No default payment method found. Please add a card first.',
        });
      }

      const paymentIntent = await this.stripeService.createPaymentIntent({
        customerId: subscription.stripeCustomerId,
        amount: amountInCents,
        paymentMethodId: defaultPm.stripePaymentMethodId,
        metadata: {
          adminId,
          purpose: 'topup',
          amount: amount.toString(),
        },
      });

      if (paymentIntent.status === 'succeeded') {
        await this.creditsService.addWalletCredits(adminId, amount, paymentIntent.id);
        return { success: true, walletBalance: await this.creditsService.getWalletBalance(adminId) };
      }

      return { success: false, message: 'Payment requires additional action', clientSecret: paymentIntent.client_secret };
    } else {
      const frontendDomain = this.configService.getOrThrow('app.frontendDomain', { infer: true });

      const session = await this.stripeService.createTopupCheckout({
        customerId: subscription.stripeCustomerId,
        amount: amountInCents,
        successUrl: `${frontendDomain}/admin/billing?topup=success&session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${frontendDomain}/admin/billing?topup=cancelled`,
        metadata: {
          adminId,
          purpose: 'topup',
          amount: amount.toString(),
        },
      });

      return { checkoutUrl: session.url, sessionId: session.id };
    }
  }
}
