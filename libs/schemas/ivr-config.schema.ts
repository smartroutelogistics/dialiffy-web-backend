import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum IvrActionType {
  TRANSFER = 'transfer',
  HANGUP = 'hangup',
  SPEAK = 'speak',
  VOICEMAIL = 'voicemail',
}

export class IvrOption {
  @Prop({ required: true })
  digit: string;

  @Prop({ required: true })
  label: string;

  @Prop({ required: true, enum: IvrActionType })
  action: IvrActionType;

  @Prop()
  transferTo?: string;

  @Prop()
  speakText?: string;
}

@Schema({ timestamps: true, collection: 'ivr_configs' })
export class IvrConfig extends Document {
  @Prop({ type: Types.ObjectId, ref: 'PhoneNumber', required: true, unique: true, index: true })
  phoneNumberId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  adminId: Types.ObjectId;

  @Prop({ default: false })
  enabled: boolean;

  @Prop({ required: true })
  greetingText: string;

  @Prop({ default: 'female' })
  greetingVoice: string;

  @Prop({ default: 'en-US' })
  greetingLanguage: string;

  @Prop({ default: 'That is not a valid option. Please try again.' })
  invalidInputText: string;

  @Prop({ default: 'We did not receive any input. Please try again.' })
  timeoutText: string;

  @Prop({ default: 10 })
  timeoutSeconds: number;

  @Prop({ default: 3 })
  maxRetries: number;

  @Prop({ type: String, enum: IvrActionType, default: IvrActionType.HANGUP })
  fallbackAction: IvrActionType;

  @Prop()
  fallbackTransferTo?: string;

  @Prop({ type: [Object], default: [] })
  options: IvrOption[];
}

export const IvrConfigSchema = SchemaFactory.createForClass(IvrConfig);

IvrConfigSchema.index({ adminId: 1, phoneNumberId: 1 });
