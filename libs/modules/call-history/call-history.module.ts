import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import {
  CallHistory,
  CallHistorySchema,
} from '@/libs/schemas/call-history.schema';
import { PhoneNumber, PhoneNumberSchema } from '@/libs/schemas/phone-number.schema';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { ContactsModule } from '@/libs/modules/contacts/contacts.module';
import { MessagingGatewayModule } from '@/libs/modules/messaging-gateway/messaging-gateway.module';
import { UsersModule } from '@/libs/modules/users/users.module';
import { PhoneNumbersModule } from '@/libs/modules/phone-numbers/phone-numbers.module';
import { CallHistoryService } from './call-history.service';
import { CallHistoryController } from './call-history.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: CallHistory.name,
        schema: CallHistorySchema,
        collection: COLLECTION_NAMES.CALL_HISTORY,
      },
      {
        name: PhoneNumber.name,
        schema: PhoneNumberSchema,
      },
      {
        name: User.name,
        schema: UserSchema,
      },
    ]),
    ContactsModule,
    MessagingGatewayModule,
    UsersModule,
    PhoneNumbersModule,
  ],
  controllers: [CallHistoryController],
  providers: [CallHistoryService],
  exports: [CallHistoryService],
})
export class CallHistoryModule {}
