import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum TelnyxEventType {
  CALL_INITIATED = 'call.initiated',
  CALL_ANSWERED = 'call.answered',
  CALL_BRIDGED = 'call.bridged',
  CALL_HANGUP = 'call.hangup',
  CALL_COST = 'call.cost',
  CALL_DTMF_RECEIVED = 'call.dtmf.received',
  CALL_RECORDING_SAVED = 'call.recording.saved',
}

export enum CallDirection {
  INCOMING = 'incoming',
  OUTGOING = 'outgoing',
}

@Schema({ timestamps: true, collection: 'call_events' })
export class CallEvent extends Document {
  @Prop({ required: true, enum: TelnyxEventType })
  eventType: TelnyxEventType;

  @Prop({ required: true })
  telnyxEventId: string;

  @Prop({ required: true })
  occurredAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'PhoneNumber', required: true, index: true })
  phoneNumberId: Types.ObjectId;

  @Prop({ required: true, index: true })
  callSessionId: string;

  @Prop({ required: true })
  callLegId: string;

  @Prop({ required: true })
  callControlId: string;

  @Prop({ enum: CallDirection })
  direction: CallDirection;

  @Prop()
  from: string;

  @Prop()
  to: string;

  @Prop()
  connectionId: string;

  @Prop()
  dtmfDigit: string;

  @Prop()
  hangupCause: string;

  @Prop()
  hangupSource: string;

  @Prop()
  sipHangupCause: string;

  @Prop()
  startTime: Date;

  @Prop()
  endTime: Date;

  @Prop({ type: Object })
  callQualityStats: any;

  @Prop()
  billedDurationSecs: number;

  @Prop()
  totalCost: string;

  @Prop({ type: Object })
  rawPayload: any;
}

export const CallEventSchema = SchemaFactory.createForClass(CallEvent);

CallEventSchema.index({ phoneNumberId: 1, occurredAt: -1 });
CallEventSchema.index({ callSessionId: 1, occurredAt: 1 });
CallEventSchema.index({ eventType: 1, occurredAt: -1 });
