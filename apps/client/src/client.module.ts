import { Module } from '@nestjs/common';
import { ClientAppController } from './client.controller';
import { ClientAppService } from './client.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import loadConfig from '@/libs/common/configs/env/index';
import { ScheduleModule } from '@nestjs/schedule';
import { MongooseModule } from '@nestjs/mongoose';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { ThrottlerModule } from '@nestjs/throttler';
import { globalThrottlerConfig } from '@/libs/common/configs/throttling/global-throttler-config';
import { AuthModule } from '@/libs/modules/auth/auth.module';
import { RefreshTokensModule } from '@/libs/modules/refresh-tokens/refresh-tokens.module';
import { UsersModule } from '@/libs/modules/users/users.module';
import { AdminsModule } from '@/libs/modules/admins/admins.module';
import { EmailModule } from '@/libs/modules/email/email.module';
import { LoggerModule } from '@/libs/common/modules/logger/logger.module';
import { RequestContextModule } from '@/libs/common/modules/request-context/request-context.module';
import { RedisModule } from '@/libs/common/modules/redis/redis.module';
import { HttpModule } from '@nestjs/axios';
import { PhoneNumbersModule } from '@/libs/modules/phone-numbers/phone-numbers.module';
import { WebhooksModule } from '@/libs/modules/webhooks/webhooks.module';
import { CallEventsModule } from '@/libs/modules/call-events/call-events.module';
import { CallHistoryModule } from '@/libs/modules/call-history/call-history.module';
import { MessagesModule } from '@/libs/modules/messages/messages.module';
import { ContactsModule } from '@/libs/modules/contacts/contacts.module';
import { MessagingGatewayModule } from '@/libs/modules/messaging-gateway/messaging-gateway.module';
import { IvrConfigModule } from '@/libs/modules/ivr/ivr-config.module';
import { SseModule } from '@/libs/modules/sse/sse.module';
import { AnalyticsModule } from '@/libs/modules/analytics/analytics.module';
import { TwoFactorModule } from '@/libs/modules/two-factor/two-factor.module';
import { CallRecordingModule } from '@/libs/modules/call-recording/call-recording.module';
import { NotificationsModule } from '@/libs/modules/notifications/notifications.module';
import { BillingModule } from '@/libs/modules/billing/billing.module';
import { SuperAdminModule } from '@/libs/modules/super-admin/super-admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [() => loadConfig()],
    }),
    ScheduleModule.forRoot(),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService<TAllConfig>) => ({
        uri: configService.getOrThrow('database.mongo_url', { infer: true }),
      }),
      inject: [ConfigService],
    }),
    {
      ...HttpModule.registerAsync({
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory(configService: ConfigService<TAllConfig>) {
          return {
            timeout: 20 * 1000,
            maxRedirects: 3,
          };
        },
      }),
      global: true,
    },
    ThrottlerModule.forRootAsync(globalThrottlerConfig),
    AuthModule,
    RefreshTokensModule,
    UsersModule.register('client'),
    AdminsModule,
    EmailModule,
    PhoneNumbersModule,
    CallHistoryModule,
    CallEventsModule,
    MessagesModule,
    ContactsModule,
    MessagingGatewayModule,
    WebhooksModule,
    IvrConfigModule,
    SseModule,
    AnalyticsModule,
    TwoFactorModule,
    CallRecordingModule,
    NotificationsModule,
    BillingModule,
    SuperAdminModule,
    RedisModule,
    LoggerModule,
    RequestContextModule,
  ],
  controllers: [ClientAppController],
  providers: [ClientAppService],
})
export class ClientAppModule {}
