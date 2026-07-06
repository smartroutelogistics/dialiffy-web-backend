import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Notification, NotificationType } from '@/libs/schemas/notification.schema';
import { MessagingGateway } from '@/libs/modules/messaging-gateway/messaging.gateway';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { PushService } from './push.service';

@Injectable()
export class NotificationsService {
  private readonly LOG_CONTEXT = 'NotificationsService';

  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<Notification>,
    private readonly pushService: PushService,
    private readonly messagingGateway: MessagingGateway,
    private readonly logger: LoggerService,
  ) {}

  async create(params: {
    userId: string;
    adminId: string;
    type: NotificationType;
    title: string;
    body: string;
    data?: Record<string, any>;
  }): Promise<Notification> {
    this.logger.log(`[DEBUG] NotificationsService.create called: type=${params.type}, userId=${params.userId}, title=${params.title}`, this.LOG_CONTEXT);

    const notification = new this.notificationModel({
      userId: new Types.ObjectId(params.userId),
      adminId: new Types.ObjectId(params.adminId),
      type: params.type,
      title: params.title,
      body: params.body,
      data: params.data || {},
    });

    const saved = await notification.save();
    this.logger.log(`[DEBUG] Notification saved to DB: ${(saved as any)._id}`, this.LOG_CONTEXT);

    this.messagingGateway.emitToUser(params.userId, 'notification:new', saved);
    this.logger.log(`[DEBUG] WebSocket notification:new emitted to user ${params.userId}`, this.LOG_CONTEXT);

    this.pushService
      .sendPush(params.userId, {
        title: params.title,
        body: params.body,
        data: { ...params.data, notificationId: (saved as any)._id.toString() },
      })
      .then(() => {
        this.logger.log(`[DEBUG] Push sendPush completed for user ${params.userId}`, this.LOG_CONTEXT);
      })
      .catch((err) => {
        this.logger.warn(`Push notification failed: ${err.message}`, this.LOG_CONTEXT);
      });

    return saved;
  }

  async getNotifications(
    userId: Types.ObjectId,
    pagination: { page?: number; limit?: number } = {},
  ) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.notificationModel
        .find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.notificationModel.countDocuments({ userId }).exec(),
    ]);

    return { data, total, page, limit };
  }

  async getUnreadCount(userId: Types.ObjectId): Promise<number> {
    return this.notificationModel.countDocuments({ userId, read: false }).exec();
  }

  async markAsRead(notificationId: string, userId: Types.ObjectId): Promise<void> {
    const result = await this.notificationModel.updateOne(
      { _id: notificationId, userId },
      { $set: { read: true } },
    );
    if (result.matchedCount === 0) {
      throw new NotFoundException('Notification not found');
    }
  }

  async markAllAsRead(userId: Types.ObjectId): Promise<void> {
    await this.notificationModel.updateMany(
      { userId, read: false },
      { $set: { read: true } },
    );
  }
}
