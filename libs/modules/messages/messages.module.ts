import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Conversation, ConversationSchema } from '@/libs/schemas/conversation.schema';
import { Message, MessageSchema } from '@/libs/schemas/message.schema';
import { PhoneNumber, PhoneNumberSchema } from '@/libs/schemas/phone-number.schema';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import { TelnyxModule } from '@/libs/modules/telnyx/telnyx.module';
import { MessagingGatewayModule } from '@/libs/modules/messaging-gateway/messaging-gateway.module';
import { LoggerModule } from '@/libs/common/modules/logger/logger.module';
import { ContactsModule } from '@/libs/modules/contacts/contacts.module';
import { CloudinaryModule } from '@/libs/common/modules/cloudinary/cloudinary.module';
import { NotificationsModule } from '@/libs/modules/notifications/notifications.module';
import { BillingModule } from '@/libs/modules/billing/billing.module';
import { UsersModule } from '@/libs/modules/users/users.module';
import { PhoneNumbersModule } from '@/libs/modules/phone-numbers/phone-numbers.module';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Conversation.name,
        schema: ConversationSchema,
        collection: COLLECTION_NAMES.CONVERSATIONS,
      },
      {
        name: Message.name,
        schema: MessageSchema,
        collection: COLLECTION_NAMES.MESSAGES,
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
    TelnyxModule,
    MessagingGatewayModule,
    LoggerModule,
    ContactsModule,
    CloudinaryModule,
    NotificationsModule,
    BillingModule,
    UsersModule,
    PhoneNumbersModule,
  ],
  controllers: [MessagesController],
  providers: [MessagesService],
  exports: [MessagesService],
})
export class MessagesModule {}
