import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';
import { CallHistoryModule } from '@/libs/modules/call-history/call-history.module';
import { CallEventsModule } from '@/libs/modules/call-events/call-events.module';
import { MessagesModule } from '@/libs/modules/messages/messages.module';
import { MessagingGatewayModule } from '@/libs/modules/messaging-gateway/messaging-gateway.module';
import { SseModule } from '@/libs/modules/sse/sse.module';
import { IvrConfigModule } from '@/libs/modules/ivr/ivr-config.module';
import { TelnyxModule } from '@/libs/modules/telnyx/telnyx.module';
import { LoggerModule } from '@/libs/common/modules/logger/logger.module';
import { RedisModule } from '@/libs/common/modules/redis/redis.module';
import { PhoneNumber, PhoneNumberSchema } from '@/libs/schemas/phone-number.schema';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { CallHistory, CallHistorySchema } from '@/libs/schemas/call-history.schema';
import { CallRecordingModule } from '@/libs/modules/call-recording/call-recording.module';
import { CloudinaryModule } from '@/libs/common/modules/cloudinary/cloudinary.module';
import { HttpModule } from '@nestjs/axios';
import { NotificationsModule } from '@/libs/modules/notifications/notifications.module';
import { BillingModule } from '@/libs/modules/billing/billing.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PhoneNumber.name, schema: PhoneNumberSchema },
      { name: User.name, schema: UserSchema },
      { name: CallHistory.name, schema: CallHistorySchema },
    ]),
    CallHistoryModule,
    CallEventsModule,
    MessagesModule,
    MessagingGatewayModule,
    SseModule,
    IvrConfigModule,
    TelnyxModule,
    CallRecordingModule,
    CloudinaryModule,
    HttpModule,
    NotificationsModule,
    LoggerModule,
    RedisModule,
    BillingModule,
  ],
  controllers: [WebhooksController],
  providers: [WebhooksService],
})
export class WebhooksModule {}
