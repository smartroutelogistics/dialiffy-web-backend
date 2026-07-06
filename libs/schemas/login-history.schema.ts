import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import {
  AuthChannel,
  LoginHistoryEvent,
} from '@/libs/common/enums/login-history-event.enum';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class LoginHistory {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: false })
  actorUserId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: false })
  refreshTokenId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: false })
  lineageId?: Types.ObjectId;

  @Prop({ type: String, enum: Object.values(LoginHistoryEvent), required: true })
  eventType: LoginHistoryEvent;

  @Prop({ type: String, required: true })
  ipAddress: string;

  @Prop({ type: String, required: true })
  userAgent: string;

  @Prop({ type: String, required: false })
  browser?: string;

  @Prop({ type: String, required: false })
  os?: string;

  @Prop({ type: String, enum: ['web', 'mobile'], required: true })
  channel: AuthChannel;

  @Prop({ type: Boolean, required: true })
  success: boolean;

  @Prop({ type: String, required: false })
  failureReason?: string;
}

export const LoginHistorySchema = SchemaFactory.createForClass(LoginHistory);

LoginHistorySchema.index({ userId: 1, _id: -1 });
LoginHistorySchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

export type LoginHistoryDocument = LoginHistory & {
  _id: Types.ObjectId;
  createdAt: Date;
};
