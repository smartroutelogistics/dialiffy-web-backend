import { ValidateNested } from 'class-validator';
import {
  AppConfig,
  AuthConfig,
  CorsConfig,
  DatabaseConfig,
  EmailConfig,
  JwtConfig,
  OAuthConfig,
  RabbitMQConfig,
  RateLimitConfig,
  RedisConfig,
  StripeConfig,
  SwaggerConfig,
  TelnyxConfig,
  WildduckConfig,
  CloudinaryConfig,
  EncryptionConfig,
  FirebaseConfig,
} from './config-validators';
import { Type } from 'class-transformer';

export class EnvironmentVariablesValidator {
  @ValidateNested()
  @Type(() => AppConfig)
  app: AppConfig;

  @ValidateNested()
  @Type(() => AppConfig)
  admin: AppConfig;

  @ValidateNested()
  @Type(() => CorsConfig)
  cors: CorsConfig;

  @ValidateNested()
  @Type(() => DatabaseConfig)
  database: DatabaseConfig;

  // @ValidateNested()
  // @Type(() => RedisConfig)
  // redis: RedisConfig;

  @ValidateNested()
  @Type(() => JwtConfig)
  jwt: JwtConfig;

  @ValidateNested()
  @Type(() => AuthConfig)
  auth: AuthConfig;

  @ValidateNested()
  @Type(() => SwaggerConfig)
  swagger: SwaggerConfig;

  @ValidateNested()
  @Type(() => RateLimitConfig)
  rate_limit: RateLimitConfig;

  @ValidateNested()
  @Type(() => OAuthConfig)
  oauth: OAuthConfig;

  @ValidateNested()
  @Type(() => EmailConfig)
  email: EmailConfig;

  @ValidateNested()
  @Type(() => StripeConfig)
  stripe: StripeConfig;

  @ValidateNested()
  @Type(() => WildduckConfig)
  wildduck: WildduckConfig;

  @ValidateNested()
  @Type(() => RabbitMQConfig)
  rabbitmq: RabbitMQConfig;

  @ValidateNested()
  @Type(() => TelnyxConfig)
  telnyx: TelnyxConfig;

  @ValidateNested()
  @Type(() => CloudinaryConfig)
  cloudinary: CloudinaryConfig;

  @ValidateNested()
  @Type(() => EncryptionConfig)
  encryption: EncryptionConfig;

  @ValidateNested()
  @Type(() => FirebaseConfig)
  firebase: FirebaseConfig;
}
