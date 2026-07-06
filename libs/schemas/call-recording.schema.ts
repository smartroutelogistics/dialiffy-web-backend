import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

export enum RecordingStatus {
  PENDING = 'pending',
  SAVED = 'saved',
  FAILED = 'failed',
}

@Schema({ timestamps: true })
export class CallRecording {
  @Prop({
    required: true,
    trim: true,
    index: true,
  })
  callSessionId: string;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CallHistory',
    index: true,
  })
  callHistoryId: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: mongoose.Types.ObjectId;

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
    trim: true,
  })
  audioUrl?: string;

  @Prop({
    trim: true,
  })
  cloudinaryPublicId?: string;

  @Prop({
    default: 0,
  })
  durationSecs: number;

  @Prop({
    default: 0,
  })
  fileSizeBytes: number;

  @Prop({
    trim: true,
    default: 'mp3',
  })
  format: string;

  @Prop({
    enum: RecordingStatus,
    default: RecordingStatus.PENDING,
    index: true,
  })
  status: RecordingStatus;
}

export const CallRecordingSchema =
  SchemaFactory.createForClass(CallRecording);

CallRecordingSchema.index({ callSessionId: 1, phoneNumberId: 1 });
CallRecordingSchema.index({ userId: 1, createdAt: -1 });
CallRecordingSchema.index({ adminId: 1, createdAt: -1 });

export type CallRecordingWithTimestamps = CallRecording & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type CallRecordingModelFields = keyof CallRecordingWithTimestamps;

export type CallRecordingModelProjection =
  ProjectionFieldsOf<CallRecordingWithTimestamps>;
