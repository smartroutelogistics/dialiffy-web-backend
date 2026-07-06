import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { MessageDirection } from '../common/enums/message-direction.enum';
import { MessageStatus } from '../common/enums/message-status.enum';

@Schema({ timestamps: true })
export class Message {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Conversation',
    required: true,
    index: true,
  })
  conversationId: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PhoneNumber',
    required: true,
    index: true,
  })
  phoneNumberId: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
    index: true,
  })
  userId?: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  adminId: mongoose.Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    unique: true,
    index: true,
  })
  telnyxMessageId: string;

  @Prop({
    enum: MessageDirection,
    required: true,
    index: true,
  })
  direction: MessageDirection;

  @Prop({ required: true, trim: true })
  from: string;

  @Prop({ required: true, trim: true })
  to: string;

  @Prop({ default: '' })
  text: string;

  @Prop({ type: [String], default: [] })
  mediaUrls: string[];

  @Prop({
    enum: MessageStatus,
    required: true,
    default: MessageStatus.QUEUED,
    index: true,
  })
  status: MessageStatus;

  @Prop({ default: 'SMS', trim: true })
  type: string;

  @Prop({ trim: true })
  cost?: string;

  @Prop()
  sentAt?: Date;

  @Prop()
  receivedAt?: Date;

  @Prop()
  deliveredAt?: Date;

  @Prop({ trim: true })
  errorCode?: string;

  @Prop({ trim: true })
  errorMessage?: string;

  @Prop({ default: false, index: true })
  deletedByUser: boolean;

  @Prop()
  deletedAt?: Date;
}

export const MessageSchema = SchemaFactory.createForClass(Message);

MessageSchema.index({ conversationId: 1, createdAt: -1 });
MessageSchema.index({ phoneNumberId: 1, createdAt: -1 });
MessageSchema.index({ userId: 1, createdAt: -1 });
