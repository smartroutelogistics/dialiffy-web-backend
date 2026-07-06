import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import * as admin from 'firebase-admin';
import { PushSubscription } from '@/libs/schemas/push-subscription.schema';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@Injectable()
export class PushService implements OnModuleInit {
  private readonly LOG_CONTEXT = 'PushService';

  constructor(
    @InjectModel(PushSubscription.name)
    private readonly subscriptionModel: Model<PushSubscription>,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {}

  onModuleInit() {
    if (admin.apps.length > 0) {
      this.logger.log('Firebase Admin already initialized', this.LOG_CONTEXT);
      return;
    }

    const serviceAccountPath = this.configService.get<string>('firebase.service_account_path');

    if (serviceAccountPath) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const serviceAccount = require(`${process.cwd()}/${serviceAccountPath}`);
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
        this.logger.log('Firebase Admin initialized', this.LOG_CONTEXT);
      } catch (err) {
        this.logger.warn(`Firebase Admin init failed: ${err.message}`, this.LOG_CONTEXT);
      }
    } else {
      this.logger.warn('Firebase service account not configured — push notifications disabled', this.LOG_CONTEXT);
    }
  }

  async subscribe(
    userId: Types.ObjectId,
    fcmToken: string,
    userAgent?: string,
  ): Promise<PushSubscription> {
    return this.subscriptionModel
      .findOneAndUpdate(
        { fcmToken },
        { $set: { userId, fcmToken, userAgent } },
        { upsert: true, new: true },
      )
      .lean()
      .exec() as Promise<PushSubscription>;
  }

  async unsubscribe(userId: Types.ObjectId, fcmToken: string): Promise<void> {
    await this.subscriptionModel.deleteOne({ userId, fcmToken });
  }

  async sendPush(
    userId: string,
    payload: { title: string; body: string; data?: Record<string, any> },
  ): Promise<void> {
    if (admin.apps.length === 0) return;

    const subscriptions = await this.subscriptionModel
      .find({ userId: new Types.ObjectId(userId) })
      .lean()
      .exec();

    if (subscriptions.length === 0) return;

    const tokens = subscriptions.map((sub) => sub.fcmToken).filter(Boolean);
    this.logger.log(`[DEBUG] Found ${tokens.length} FCM tokens for user ${userId}`, this.LOG_CONTEXT);
    tokens.forEach((t, i) => {
      this.logger.log(`[DEBUG] Token[${i}]: length=${t?.length}, preview=${t?.substring(0, 20)}...`, this.LOG_CONTEXT);
    });

    if (tokens.length === 0) {
      this.logger.warn('[DEBUG] No valid FCM tokens after filtering', this.LOG_CONTEXT);
      return;
    }

    const stringData: Record<string, string> = {};
    if (payload.data) {
      Object.entries(payload.data).forEach(([key, value]) => {
        stringData[key] = String(value);
      });
    }

    stringData.title = payload.title;
    stringData.body = payload.body;

    const message = {
      tokens,
      data: stringData,
    };
    this.logger.log(`[DEBUG] FCM message payload: ${JSON.stringify({ ...message, tokens: [`${tokens.length} tokens`] })}`, this.LOG_CONTEXT);

    const response = await admin.messaging().sendEachForMulticast(message);
    this.logger.log(`[DEBUG] FCM response: success=${response.successCount}, failure=${response.failureCount}`, this.LOG_CONTEXT);

    if (response.failureCount > 0) {
      const tokensToRemove: string[] = [];
      response.responses.forEach((resp, idx) => {
        if (resp.error) {
          const code = resp.error.code;
          this.logger.warn(
            `[DEBUG] FCM error for token[${idx}]: code=${code}, message=${resp.error.message}, stack=${resp.error.stack}`,
            this.LOG_CONTEXT,
          );
          if (
            code === 'messaging/invalid-registration-token' ||
            code === 'messaging/registration-token-not-registered'
          ) {
            tokensToRemove.push(tokens[idx]);
          }
        }
      });

      if (tokensToRemove.length > 0) {
        await this.subscriptionModel.deleteMany({
          fcmToken: { $in: tokensToRemove },
        });
        this.logger.log(
          `Removed ${tokensToRemove.length} expired FCM tokens`,
          this.LOG_CONTEXT,
        );
      }
    }
  }
}
