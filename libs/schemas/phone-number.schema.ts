import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { PhoneNumberStatus } from '../common/enums/phone-number-status.enum';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

@Schema({ timestamps: true })
export class PhoneNumber {
  @Prop({
    required: true,
    unique: true,
    trim: true,
    index: true
  })
  number: string;

  @Prop({
    required: true,
    trim: true,
  })
  country: string;

  @Prop({
    required: true,
    trim: true,
  })
  provider: string;

  @Prop({
    trim: true,
  })
  providerReference?: string;
  

  @Prop({
    trim: true,
  })
  providerNumberId: string

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  })
  adminId: mongoose.Types.ObjectId;

  @Prop({
    trim: true,
  })
  sipTrunkId?: string;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SipCredentials',
    required: false,
  })
  sip_connection?: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.Decimal128,
    default: 0,
  })
  monthlyCost: mongoose.Types.Decimal128;

  @Prop({
    type: mongoose.Schema.Types.Decimal128,
    default: 0,
  })
  setupCost: mongoose.Types.Decimal128;

  @Prop({
    enum: PhoneNumberStatus,
    default: PhoneNumberStatus.AVAILABLE,
  })
  status: PhoneNumberStatus;

  @Prop({
    default: false,
  })
  recordingEnabled: boolean;
}

export const PhoneNumberSchema = SchemaFactory.createForClass(PhoneNumber);

export type PhoneNumberWithTimestamps = PhoneNumber & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type PhoneNumberModelFields = keyof PhoneNumberWithTimestamps;

export type PhoneNumberModelProjection =
  ProjectionFieldsOf<PhoneNumberWithTimestamps>;
