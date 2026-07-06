import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import {
  PhoneNumber,
  PhoneNumberSchema,
} from '@/libs/schemas/phone-number.schema';
import {
  SipCredentials,
  SipCredentialsSchema,
} from '@/libs/schemas/sip-credentials.schema';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { Subscription, SubscriptionSchema } from '@/libs/schemas/subscription.schema';
import { Plan, PlanSchema } from '@/libs/schemas/plan.schema';
import { PhoneNumbersService } from './phone-numbers.service';
import { SipCredentialsService } from './sip-credentials.service';
import { PhoneNumbersController } from './controllers/phone-numbers.controller';
import { TelnyxModule } from '../telnyx/telnyx.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: PhoneNumber.name,
        schema: PhoneNumberSchema,
        collection: COLLECTION_NAMES.PHONE_NUMBERS,
      },
      {
        name: SipCredentials.name,
        schema: SipCredentialsSchema,
        collection: COLLECTION_NAMES.SIP_CREDENTIALS,
      },
      {
        name: User.name,
        schema: UserSchema,
        collection: COLLECTION_NAMES.USERS,
      },
      {
        name: Subscription.name,
        schema: SubscriptionSchema,
        collection: COLLECTION_NAMES.SUBSCRIPTIONS,
      },
      {
        name: Plan.name,
        schema: PlanSchema,
        collection: COLLECTION_NAMES.PLANS,
      },
    ]),
    TelnyxModule,
    forwardRef(() => UsersModule),
  ],
  controllers: [PhoneNumbersController],
  providers: [PhoneNumbersService, SipCredentialsService],
  exports: [PhoneNumbersService, SipCredentialsService],
})
export class PhoneNumbersModule {}
