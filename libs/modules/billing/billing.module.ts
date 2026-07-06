import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import { Plan, PlanSchema } from '@/libs/schemas/plan.schema';
import { Subscription, SubscriptionSchema } from '@/libs/schemas/subscription.schema';
import { AdminCredits, AdminCreditsSchema } from '@/libs/schemas/admin-credits.schema';
import { Transaction, TransactionSchema } from '@/libs/schemas/transaction.schema';
import { PaymentMethod, PaymentMethodSchema } from '@/libs/schemas/payment-method.schema';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { PhoneNumber, PhoneNumberSchema } from '@/libs/schemas/phone-number.schema';
import { SipCredentials, SipCredentialsSchema } from '@/libs/schemas/sip-credentials.schema';
import { LoggerModule } from '@/libs/common/modules/logger/logger.module';
import { TelnyxModule } from '@/libs/modules/telnyx/telnyx.module';
import { BillingConfigService } from './billing-config.service';
import { StripeService } from './stripe.service';
import { CreditsService } from './credits.service';
import { SubscriptionService } from './subscription.service';
import { PaymentMethodService } from './payment-method.service';
import { TopupService } from './topup.service';
import { BillingChargeService } from './billing-charge.service';
import { StripeWebhookHandler } from './stripe-webhook.handler';
import { SipConnectionGateService } from './sip-connection-gate.service';
import { BillingController } from './controllers/billing.controller';
import { StripeWebhookController } from './controllers/stripe-webhook.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Plan.name, schema: PlanSchema, collection: COLLECTION_NAMES.PLANS },
      { name: Subscription.name, schema: SubscriptionSchema, collection: COLLECTION_NAMES.SUBSCRIPTIONS },
      { name: AdminCredits.name, schema: AdminCreditsSchema, collection: COLLECTION_NAMES.ADMIN_CREDITS },
      { name: Transaction.name, schema: TransactionSchema, collection: COLLECTION_NAMES.TRANSACTIONS },
      { name: PaymentMethod.name, schema: PaymentMethodSchema, collection: COLLECTION_NAMES.PAYMENT_METHODS },
      { name: User.name, schema: UserSchema, collection: COLLECTION_NAMES.USERS },
      { name: PhoneNumber.name, schema: PhoneNumberSchema, collection: COLLECTION_NAMES.PHONE_NUMBERS },
      { name: SipCredentials.name, schema: SipCredentialsSchema, collection: COLLECTION_NAMES.SIP_CREDENTIALS },
    ]),
    LoggerModule,
    TelnyxModule,
  ],
  controllers: [
    BillingController,
    StripeWebhookController,
  ],
  providers: [
    BillingConfigService,
    StripeService,
    CreditsService,
    SubscriptionService,
    PaymentMethodService,
    TopupService,
    BillingChargeService,
    StripeWebhookHandler,
    SipConnectionGateService,
  ],
  exports: [
    BillingConfigService,
    StripeService,
    CreditsService,
    SubscriptionService,
    PaymentMethodService,
    TopupService,
    BillingChargeService,
    StripeWebhookHandler,
    SipConnectionGateService,
  ],
})
export class BillingModule {}
