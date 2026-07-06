import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Notification, NotificationSchema } from '@/libs/schemas/notification.schema';
import { PushSubscription, PushSubscriptionSchema } from '@/libs/schemas/push-subscription.schema';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import { MessagingGatewayModule } from '@/libs/modules/messaging-gateway/messaging-gateway.module';
import { LoggerModule } from '@/libs/common/modules/logger/logger.module';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Notification.name,
        schema: NotificationSchema,
        collection: COLLECTION_NAMES.NOTIFICATIONS,
      },
      {
        name: PushSubscription.name,
        schema: PushSubscriptionSchema,
        collection: COLLECTION_NAMES.PUSH_SUBSCRIPTIONS,
      },
    ]),
    MessagingGatewayModule,
    LoggerModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, PushService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
