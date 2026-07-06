import { IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';

export enum TelnyxCallEventType {
  CALL_INITIATED = 'call.initiated',
  CALL_ANSWERED = 'call.answered',
  CALL_BRIDGED = 'call.bridged',
  CALL_HANGUP = 'call.hangup',
  CALL_COST = 'call.cost',
  CALL_DTMF_RECEIVED = 'call.dtmf.received',
  CALL_RECORDING_SAVED = 'call.recording.saved',
}

export enum TelnyxMessageEventType {
  MESSAGE_RECEIVED = 'message.received',
  MESSAGE_SENT = 'message.sent',
  MESSAGE_FINALIZED = 'message.finalized',
}

export class TelnyxCallPayload {
  call_control_id?: string;
  call_leg_id?: string;
  call_session_id?: string;
  client_state?: string;
  connection_id?: string;
  from?: string;
  to?: string;
  direction?: 'incoming' | 'outgoing';
  state?: string;
  start_time?: string;
  answer_time?: string;
  end_time?: string;
  hangup_cause?: string;
  hangup_source?: string;
  sip_hangup_cause?: string;
  calling_party_type?: string;
  codec?: string;
  sampling_rate?: number;
  call_quality_stats?: {
    inbound?: {
      mos?: string;
      packet_count?: string;
      skip_packet_count?: string;
      jitter_max_variance?: string;
      jitter_packet_count?: string;
    };
    outbound?: {
      packet_count?: string;
      skip_packet_count?: string;
    };
  };
  billed_duration_secs?: number;
  total_cost?: string;
  cost_parts?: Array<{
    billed_duration_secs?: number;
    call_part?: string;
    cost?: string;
    currency?: string;
    rate?: string;
  }>;
  billing_group_id?: string;
  status?: string;
  digit?: string;
  recording_urls?: {
    mp3?: string;
    wav?: string;
  };
  recording_channels?: string;
  telnyx_error?: any;
  custom_headers?: Array<{
    name: string;
    value: string;
  }>;
}

export class TelnyxWebhookEventData {
  @IsString()
  @IsNotEmpty()
  event_type: string;

  @IsString()
  id: string;

  @IsString()
  @IsOptional()
  occurred_at?: string;

  @IsObject()
  payload: TelnyxCallPayload;

  @IsString()
  @IsOptional()
  record_type?: string;
}

export class TelnyxWebhookDto {
  @IsObject()
  @IsNotEmpty()
  data: TelnyxWebhookEventData;

  @IsObject()
  @IsOptional()
  meta?: {
    attempt?: number;
    delivered_to?: string;
  };
}
