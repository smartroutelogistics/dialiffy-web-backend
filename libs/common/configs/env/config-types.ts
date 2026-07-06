import {
  AppConfig,
  AuthConfig,
  BillingConfig,
  CorsConfig,
  DatabaseConfig,
  EmailConfig,
  GoDaddyConfig,
  JwtConfig,
  OAuthConfig,
  RabbitMQConfig,
  RateLimitConfig,
  RedisConfig,
  StripeConfig,
  SwaggerConfig,
  TelnyxConfig,
  VerifyDnsConfig,
  WildduckConfig,
  AzureConfig,
  CloudinaryConfig,
  EncryptionConfig,
  FirebaseConfig,
} from './validators/config-validators';

export interface TAllConfig {
  admin: AppConfig;
  app: AppConfig;
  auth: AuthConfig;
  cors: CorsConfig;
  database: DatabaseConfig;
  jwt: JwtConfig;
  swagger: SwaggerConfig;
  rate_limit: RateLimitConfig;
  oauth: OAuthConfig;
  email: EmailConfig;
  stripe: StripeConfig;
  wildduck: WildduckConfig;
  rabbitmq: RabbitMQConfig;
  verify_dns: VerifyDnsConfig;
  go_daddy: GoDaddyConfig;
  azure_api: AzureConfig;
  redis: RedisConfig;
  telnyx: TelnyxConfig;
  cloudinary: CloudinaryConfig;
  encryption: EncryptionConfig;
  firebase: FirebaseConfig;
  billing: BillingConfig;
}
