import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsArray,
  ValidateNested,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';

// Nested DTOs for subdocuments
class NoiseSuppressionDetailsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  engine?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  attenuation_limit?: number | null;
}

class JitterBufferDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  enable_jitter_buffer?: boolean;

  @ApiPropertyOptional({ default: 60 })
  @IsOptional()
  @IsNumber()
  jitterbuffer_msec_min?: number;

  @ApiPropertyOptional({ default: 200 })
  @IsOptional()
  @IsNumber()
  jitterbuffer_msec_max?: number;
}

class RtcpSettingsDto {
  @ApiPropertyOptional({ default: 'rtp+1' })
  @IsOptional()
  @IsString()
  port?: string;

  @ApiPropertyOptional({ default: 5 })
  @IsOptional()
  @IsNumber()
  report_frequency_secs?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  capture_enabled?: boolean;
}

class InboundSettingsDto {
  @ApiPropertyOptional({ default: 'E.164-national' })
  @IsOptional()
  @IsString()
  ani_number_format?: string;

  @ApiPropertyOptional({ default: 'e164' })
  @IsOptional()
  @IsString()
  dnis_number_format?: string;

  @ApiPropertyOptional({ default: [] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  codecs?: string[];

  @ApiPropertyOptional({ default: 'sequential' })
  @IsOptional()
  @IsString()
  default_routing_method?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  channel_limit?: number | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  instant_ringback_enabled?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  generate_ringback_tone?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isup_headers_enabled?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  prack_enabled?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  sip_compact_headers_enabled?: boolean;

  @ApiPropertyOptional({ default: 'disabled' })
  @IsOptional()
  @IsString()
  simultaneous_ringing?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  timeout_1xx_secs?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  timeout_2xx_secs?: number | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  shaken_stir_enabled?: boolean;
}

class OutboundSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  call_parking_enabled?: boolean | null;

  @ApiPropertyOptional({ default: '' })
  @IsOptional()
  @IsString()
  ani_override?: string;

  @ApiPropertyOptional({ default: 'always' })
  @IsOptional()
  @IsString()
  ani_override_type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  channel_limit?: number | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  instant_ringback_enabled?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  generate_ringback_tone?: boolean;

  @ApiPropertyOptional({ default: 'US' })
  @IsOptional()
  @IsString()
  localization?: string;

  @ApiPropertyOptional({ default: 'customer' })
  @IsOptional()
  @IsString()
  t38_reinvite_source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  outbound_voice_profile_id?: string | null;
}

export class CreateSipCredentialsDto {
  @ApiProperty({ description: 'Telnyx connection ID' })
  @IsNotEmpty()
  @IsString()
  connection_id: string;

  @ApiPropertyOptional({ default: 'credential_connection' })
  @IsOptional()
  @IsString()
  record_type?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiProperty({ description: 'SIP username' })
  @IsNotEmpty()
  @IsString()
  user_name: string;

  @ApiPropertyOptional({ default: 'Not Registered' })
  @IsOptional()
  @IsString()
  registration_status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  registration_status_updated_at?: Date | null;

  @ApiProperty({ description: 'SIP password (will be hashed)' })
  @IsNotEmpty()
  @IsString()
  password: string;

  @ApiPropertyOptional({ default: 'Latency' })
  @IsOptional()
  @IsString()
  anchorsite_override?: string;

  @ApiProperty({ description: 'Connection name' })
  @IsNotEmpty()
  @IsString()
  connection_name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sip_uri_calling_preference?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  default_on_hold_comfort_noise_enabled?: boolean;

  @ApiPropertyOptional({ default: 'RFC 2833' })
  @IsOptional()
  @IsString()
  dtmf_type?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  encode_contact_header_enabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  encrypted_media?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  onnet_t38_passthrough_enabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ios_push_credential_id?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  android_push_credential_id?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  third_party_control_enabled?: boolean;

  @ApiPropertyOptional({ default: 'disabled' })
  @IsOptional()
  @IsString()
  noise_suppression?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => NoiseSuppressionDetailsDto)
  noise_suppression_details?: NoiseSuppressionDetailsDto;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => JitterBufferDto)
  jitter_buffer?: JitterBufferDto;

  @ApiPropertyOptional({ default: [] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  webhook_event_url?: string;

  @ApiPropertyOptional({ default: '' })
  @IsOptional()
  @IsString()
  webhook_event_failover_url?: string;

  @ApiPropertyOptional({ default: '2' })
  @IsOptional()
  @IsString()
  webhook_api_version?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  webhook_timeout_secs?: number | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  call_cost_in_webhooks?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => RtcpSettingsDto)
  rtcp_settings?: RtcpSettingsDto;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => InboundSettingsDto)
  inbound?: InboundSettingsDto;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateNested()
  @Type(() => OutboundSettingsDto)
  outbound?: OutboundSettingsDto;
}
