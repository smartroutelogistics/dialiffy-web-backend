import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

// Subdocument schemas for nested objects
@Schema({ _id: false })
export class NoiseSuppressionDetails {
  @Prop({ required: false })
  engine?: string | null;

  @Prop({ required: false })
  attenuation_limit?: number | null;
}

@Schema({ _id: false })
export class JitterBuffer {
  @Prop({ default: false })
  enable_jitter_buffer: boolean;

  @Prop({ default: 60 })
  jitterbuffer_msec_min: number;

  @Prop({ default: 200 })
  jitterbuffer_msec_max: number;
}

@Schema({ _id: false })
export class RtcpSettings {
  @Prop({ default: 'rtp+1' })
  port: string;

  @Prop({ default: 5 })
  report_frequency_secs: number;

  @Prop({ default: false })
  capture_enabled: boolean;
}

@Schema({ _id: false })
export class InboundSettings {
  @Prop({ default: 'E.164-national' })
  ani_number_format: string;

  @Prop({ default: 'e164' })
  dnis_number_format: string;

  @Prop({ type: [String], default: [] })
  codecs: string[];

  @Prop({ default: 'sequential' })
  default_routing_method: string;

  @Prop({ required: false })
  channel_limit?: number | null;

  @Prop({ default: false })
  instant_ringback_enabled: boolean;

  @Prop({ default: false })
  generate_ringback_tone: boolean;

  @Prop({ default: false })
  isup_headers_enabled: boolean;

  @Prop({ default: false })
  prack_enabled: boolean;

  @Prop({ default: true })
  sip_compact_headers_enabled: boolean;

  @Prop({ default: 'disabled' })
  simultaneous_ringing: string;

  @Prop({ required: false })
  timeout_1xx_secs?: number | null;

  @Prop({ required: false })
  timeout_2xx_secs?: number | null;

  @Prop({ default: false })
  shaken_stir_enabled: boolean;
}

@Schema({ _id: false })
export class OutboundSettings {
  @Prop({ required: false })
  call_parking_enabled?: boolean | null;

  @Prop({ default: '' })
  ani_override: string;

  @Prop({ default: 'always' })
  ani_override_type: string;

  @Prop({ required: false })
  channel_limit?: number | null;

  @Prop({ default: true })
  instant_ringback_enabled: boolean;

  @Prop({ default: false })
  generate_ringback_tone: boolean;

  @Prop({ default: 'US' })
  localization: string;

  @Prop({ default: 'customer' })
  t38_reinvite_source: string;

  @Prop({ required: false })
  outbound_voice_profile_id?: string | null;
}

@Schema({ timestamps: true })
export class SipCredentials {
  @Prop({
    required: true,
    unique: true,
    trim: true,
  })
  connection_id: string;

  @Prop({
    default: 'credential_connection',
  })
  record_type: string;

  @Prop({
    default: true,
  })
  active: boolean;

  @Prop({
    required: true,
    trim: true,
  })
  user_name: string;

  @Prop({
    default: 'Not Registered',
  })
  registration_status: string;

  @Prop({
    required: false,
  })
  registration_status_updated_at?: Date | null;

  @Prop({
    required: true,
  })
  password: string;

  @Prop({
    default: 'Latency',
  })
  anchorsite_override: string;

  @Prop({
    required: true,
    trim: true,
  })
  connection_name: string;

  @Prop({
    required: false,
  })
  sip_uri_calling_preference?: string | null;

  @Prop({
    default: true,
  })
  default_on_hold_comfort_noise_enabled: boolean;

  @Prop({
    default: 'RFC 2833',
  })
  dtmf_type: string;

  @Prop({
    default: false,
  })
  encode_contact_header_enabled: boolean;

  @Prop({
    required: false,
  })
  encrypted_media?: string | null;

  @Prop({
    default: false,
  })
  onnet_t38_passthrough_enabled: boolean;

  @Prop({
    required: false,
  })
  ios_push_credential_id?: string | null;

  @Prop({
    required: false,
  })
  android_push_credential_id?: string | null;

  @Prop({
    default: false,
  })
  third_party_control_enabled: boolean;

  @Prop({
    default: 'disabled',
  })
  noise_suppression: string;

  @Prop({ type: NoiseSuppressionDetails })
  noise_suppression_details: NoiseSuppressionDetails;

  @Prop({ type: JitterBuffer })
  jitter_buffer: JitterBuffer;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({
    trim: true,
  })
  webhook_event_url: string;

  @Prop({
    default: '',
  })
  webhook_event_failover_url: string;

  @Prop({
    default: '2',
  })
  webhook_api_version: string;

  @Prop({
    required: false,
  })
  webhook_timeout_secs?: number | null;

  @Prop({
    default: false,
  })
  call_cost_in_webhooks: boolean;

  @Prop({ type: RtcpSettings })
  rtcp_settings: RtcpSettings;

  @Prop({ type: InboundSettings })
  inbound: InboundSettings;

  @Prop({ type: OutboundSettings })
  outbound: OutboundSettings;
}

export const SipCredentialsSchema =
  SchemaFactory.createForClass(SipCredentials);

export type SipCredentialsWithTimestamps = SipCredentials & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type SipCredentialsModelFields = keyof SipCredentialsWithTimestamps;

export type SipCredentialsModelProjection =
  ProjectionFieldsOf<SipCredentialsWithTimestamps>;
