import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CallEvent, TelnyxEventType, CallDirection } from '@/libs/schemas/call-event.schema';
import { TelnyxWebhookDto } from '@/libs/modules/webhooks/dtos/telnyx-webhook.dto';

@Injectable()
export class CallEventsService {
  constructor(
    @InjectModel(CallEvent.name)
    private readonly callEventModel: Model<CallEvent>,
  ) {}

  async createEvent(
    phoneNumberId: Types.ObjectId,
    webhookData: TelnyxWebhookDto,
  ): Promise<CallEvent> {
    const { data } = webhookData;
    const { payload } = data;

    const event = new this.callEventModel({
      eventType: data.event_type as TelnyxEventType,
      telnyxEventId: data.id,
      occurredAt: new Date(data.occurred_at),
      phoneNumberId,
      callSessionId: payload.call_session_id,
      callLegId: payload.call_leg_id,
      callControlId: payload.call_control_id,
      direction: payload.direction as CallDirection,
      from: payload.from,
      to: payload.to,
      connectionId: payload.connection_id,
      hangupCause: payload.hangup_cause,
      hangupSource: payload.hangup_source,
      sipHangupCause: payload.sip_hangup_cause,
      startTime: payload.start_time ? new Date(payload.start_time) : undefined,
      endTime: payload.end_time ? new Date(payload.end_time) : undefined,
      callQualityStats: payload.call_quality_stats,
      billedDurationSecs: payload.billed_duration_secs,
      totalCost: payload.total_cost,
      rawPayload: payload,
    });

    return event.save();
  }

  async findByCallSessionId(callSessionId: string): Promise<CallEvent[]> {
    return this.callEventModel
      .find({ callSessionId })
      .sort({ occurredAt: 1 })
      .exec();
  }

  async findByCallLegId(callLegId: string): Promise<CallEvent | null> {
    return this.callEventModel
      .findOne({ callLegId })
      .sort({ occurredAt: 1 })
      .exec();
  }

  async findByPhoneNumber(
    phoneNumberId: Types.ObjectId,
    limit = 100,
  ): Promise<CallEvent[]> {
    return this.callEventModel
      .find({ phoneNumberId })
      .sort({ occurredAt: -1 })
      .limit(limit)
      .exec();
  }
}
