import {
  IS_ALPHA,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPort,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export class AppConfig {
  @IsEnum(Environment)
  env: 'development' | 'production' | 'test';

  @IsInt()
  @Min(1)
  @Max(65535)
  client_port: number;

  @IsInt()
  @Min(1)
  @Max(65535)
  payment_worker_port: number;

  @IsString()
  // @IsUrl()
  url: string;

  @IsString()
  apiPrefix: string;

  @IsString()
  // @IsUrl()
  localFrontendDomain: string;

  @IsString()
  // @IsUrl()
  frontendDomain: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  rest_api_port: number;

  @IsInt()
  @Min(1)
  @Max(65535)
  azure_app_port: number;
}

export class CorsConfig {
  @IsArray()
  @IsString({ each: true })
  allowedOrigins: string[];
}

export class DatabaseConfig {
  @IsString()
  mongo_url: string;

  @IsBoolean()
  logging: boolean;
}

export class RedisConfig {
  @IsOptional()
  @IsString()
  host?: string;

  @IsOptional()
  @IsPort()
  port?: number;

  @IsOptional()
  @IsInt()
  db?: number;

  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  password?: string;
}

export class JwtConfig {
  @IsString()
  secret: string;

  @IsString()
  specialAuthSecret: string;

  @IsString()
  emailVerificationSecret: string;

  @IsInt()
  emailVerifyExpiresIn: number;

  @IsInt()
  expiresIn: number;

  @IsString()
  refreshTokenSecret: string;

  @IsInt()
  refreshTokenExpiresIn: number;

  @IsString()
  twoFactorSecret: string;

  @IsInt()
  twoFactorExpiresIn: number;
}

export class AuthConfig {
  @IsInt()
  @Min(0)
  refreshGraceWindowMs: number;

  @IsInt()
  @Min(1)
  absoluteCapDays: number;
}

export class SwaggerConfig {
  @IsOptional()
  @IsString()
  user: string = 'mehmood';

  @IsOptional()
  @IsString()
  password: string = 'postermails';
}

export class RateLimitConfigGroup {
  @IsOptional()
  @IsInt()
  ttl: number = 1000;

  @IsOptional()
  @IsInt()
  limit: number = 100;
}

export class RateLimitConfig {
  @IsOptional()
  @IsString()
  storage?: string;

  @ValidateNested()
  @Type(() => RateLimitConfigGroup)
  global: RateLimitConfigGroup;

  @ValidateNested()
  @Type(() => RateLimitConfigGroup)
  login: RateLimitConfigGroup;
}

export class OAuthProviderConfig {
  @IsString()
  client_id: string;

  @IsString()
  client_secret: string;

  @IsOptional()
  @IsString()
  // @IsUrl()
  local_redirect_uri?: string;

  @IsOptional()
  @IsString()
  // @IsUrl()
  prod_redirect_uri?: string;
}

export class OAuthConfig {
  @ValidateNested()
  @Type(() => OAuthProviderConfig)
  google: OAuthProviderConfig;

  @ValidateNested()
  @Type(() => OAuthProviderConfig)
  github: OAuthProviderConfig;
}

export class EmailConfig {
  @IsString()
  host: string;

  @IsInt()
  port: number;

  @IsBoolean()
  secure: boolean;

  @IsString()
  user: string;

  @IsString()
  pass: string;

  @IsString()
  from: string;
}

export class StripeConfig {
  @IsString()
  secret_key: string;

  @IsString()
  publishKey: string;

  @IsString()
  webhook_secret: string;
}

export class WildduckConfig {
  // @IsUrl()
  @IsString()
  baseUrl: string;

  @IsString()
  accessToken: string;
}

export class RabbitMQExchangeConfig {
  @IsString()
  name: string;

  @IsString()
  type: string;

  @IsOptional()
  @IsString()
  routing_key?: string;
}

export class RabbitMQQueueConfig {
  @IsString()
  name: string;
}

export class RabbitMQQueuesConfig {
  @ValidateNested()
  @Type(() => RabbitMQQueueConfig)
  payment: RabbitMQQueueConfig;

  @ValidateNested()
  @Type(() => RabbitMQQueueConfig)
  dlx: RabbitMQQueueConfig;
}

export class RabbitMQExchangesConfig {
  @ValidateNested()
  @Type(() => RabbitMQExchangeConfig)
  payment: RabbitMQExchangeConfig;

  @ValidateNested()
  @Type(() => RabbitMQExchangeConfig)
  dlx: RabbitMQExchangeConfig;
}

export class RabbitMQConfig {
  @IsString()
  host: string;

  @IsInt()
  port: number;

  @IsString()
  username: string;

  @IsString()
  password: string;
}

export class VerifyDnsConfig {
  @IsString()
  baseUrl: string;
}

export class GoDaddyConfig {
  // @IsUrl()
  @IsString()
  baseUrl: string;

  @IsString()
  defaultPassword: string;
}

export class AzureConfig {
  @IsString()
  baseUrl: string;

  @IsString()
  apiKey: string;
}

export class TelnyxConfig {
  @IsString()
  api_key: string;
}

export class CloudinaryConfig {
  @IsString()
  cloud_name: string;

  @IsString()
  api_key: string;

  @IsString()
  api_secret: string;
}

export class EncryptionConfig {
  @IsString()
  secret: string;
}

export class FirebaseConfig {
  @IsString()
  service_account_path: string;
}

export class BillingPricingConfig {
  @IsNumber()
  inbound_message_cost: number;

  @IsNumber()
  outbound_message_cost: number;

  @IsNumber()
  inbound_call_cost_per_minute: number;

  @IsNumber()
  outbound_call_cost_per_minute: number;

  @IsNumber()
  recording_cost_per_minute: number;

  @IsNumber()
  phone_number_monthly: number;

  @IsNumber()
  messaging_profile_monthly: number;
}

export class BillingThresholdsConfig {
  @IsNumber()
  low_balance_warning: number;

  @IsNumber()
  service_cutoff: number;
}

export class BillingTopupConfig {
  @IsNumber()
  minimum_amount: number;
}

export class BillingPlanConfig {
  @IsString()
  name: string;

  @IsNumber()
  price: number;

  @IsInt()
  max_phone_numbers: number;

  @IsInt()
  max_users: number;
}

export class BillingPlansConfig {
  @ValidateNested()
  @Type(() => BillingPlanConfig)
  essentials: BillingPlanConfig;

  @ValidateNested()
  @Type(() => BillingPlanConfig)
  standard: BillingPlanConfig;
}

export class BillingConfig {
  @ValidateNested()
  @Type(() => BillingPricingConfig)
  pricing: BillingPricingConfig;

  @ValidateNested()
  @Type(() => BillingThresholdsConfig)
  thresholds: BillingThresholdsConfig;

  @ValidateNested()
  @Type(() => BillingTopupConfig)
  topup: BillingTopupConfig;

  @ValidateNested()
  @Type(() => BillingPlansConfig)
  plans: BillingPlansConfig;
}
