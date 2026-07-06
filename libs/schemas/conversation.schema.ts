import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { MessageDirection } from '../common/enums/message-direction.enum';

@Schema({ timestamps: true })
export class Conversation {
  /** Our Telnyx phone number involved in this conversation */
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PhoneNumber',
    required: true,
    index: true,
  })
  phoneNumberId: mongoose.Types.ObjectId;

  /** The sub-user assigned to the phone number */
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: mongoose.Types.ObjectId;

  /** The admin account that owns the phone number */
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  adminId: mongoose.Types.ObjectId;

  /** The external contact's phone number (E.164) */
  @Prop({
    required: true,
    trim: true,
    index: true,
  })
  externalNumber: string;

  /** Unread inbound messages count; resets to 0 when user opens the conversation */
  @Prop({ default: 0 })
  unreadCount: number;

  /** Preview text of the last message (truncated) */
  @Prop({ trim: true })
  lastMessageText?: string;

  /** Direction of the last message (to show arrow indicator in UI) */
  @Prop({ enum: MessageDirection })
  lastMessageDirection?: MessageDirection;

  /** Timestamp of last message; used to sort conversations by recency */
  @Prop({ index: true })
  lastMessageAt?: Date;

  @Prop({ default: false, index: true })
  deletedByUser: boolean;

  @Prop()
  deletedAt?: Date;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);

// A phone number can only have one conversation per external number
ConversationSchema.index(
  { phoneNumberId: 1, externalNumber: 1 },
  { unique: true },
);

ConversationSchema.index({ userId: 1, lastMessageAt: -1 });
ConversationSchema.index({ adminId: 1, lastMessageAt: -1 });

export type ConversationWithTimestamps = Conversation & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};
