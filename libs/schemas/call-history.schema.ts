import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { CallDirection } from '../common/enums/call-direction.enum';
import { CallStatus } from '../common/enums/call-status.enum';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

@Schema({ timestamps: true })
export class CallHistory {
  @Prop({
    required: true,
    // unique: true,
    trim: true,
    index: true,
  })
  callSessionId: string;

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
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PhoneNumber',
    required: true,
    index: true,
  })
  phoneNumberId: mongoose.Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    index: true,
  })
  contactedNumber: string;

  @Prop({
    trim: true,
    index: true,
  })
  contactedName?: string;

  @Prop({
    enum: CallDirection,
    required: true,
    index: true,
  })
  direction: CallDirection;

  @Prop({
    enum: CallStatus,
    required: true,
    index: true,
  })
  status: CallStatus;

  @Prop({
    default: 0,
  })
  duration: number;

  @Prop({
    required: true,
    index: true,
  })
  startTime: Date;

  @Prop()
  endTime?: Date;

  @Prop({
    trim: true,
  })
  hangupCause?: string;

  @Prop()
  billedDurationSecs?: number;

  @Prop()
  totalCost?: string;

  @Prop({ type: Object })
  callQualityStats?: any;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CallRecording',
  })
  recordingId?: mongoose.Types.ObjectId;

  @Prop({
    default: false,
  })
  hasRecording: boolean;
}

export const CallHistorySchema = SchemaFactory.createForClass(CallHistory);

// Compound unique index to allow multiple history records per call session (one per user/phone)
CallHistorySchema.index({ callSessionId: 1, phoneNumberId: 1 }, { unique: true });

CallHistorySchema.index({ phoneNumberId: 1, startTime: -1 });
CallHistorySchema.index({ phoneNumberId: 1, direction: 1, startTime: -1 });
CallHistorySchema.index({ phoneNumberId: 1, status: 1, startTime: -1 });
CallHistorySchema.index({ phoneNumberId: 1, contactedNumber: 1 });
CallHistorySchema.index({ phoneNumberId: 1, contactedName: 'text' });
CallHistorySchema.index({ userId: 1, startTime: -1 });
CallHistorySchema.index({ adminId: 1, startTime: -1 });

export type CallHistoryWithTimestamps = CallHistory & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type CallHistoryModelFields = keyof CallHistoryWithTimestamps;

export type CallHistoryModelProjection =
  ProjectionFieldsOf<CallHistoryWithTimestamps>;
