import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import loadConfig from '@/libs/common/configs/env/index';
import { MongooseModule } from '@nestjs/mongoose';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { AuthModule } from '@/libs/modules/auth/auth.module';
import { AdminsModule } from '@/libs/modules/admins/admins.module';
import { RefreshTokensModule } from '@/libs/modules/refresh-tokens/refresh-tokens.module';
import { EmailModule } from '@/libs/modules/email/email.module';
import { LoggerModule } from '@/libs/common/modules/logger/logger.module';
import { RequestContextModule } from '@/libs/common/modules/request-context/request-context.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [() => loadConfig()],
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService<TAllConfig>) => ({
        uri: configService.getOrThrow('database.mongo_url', { infer: true }),
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    AdminsModule,
    RefreshTokensModule,
    EmailModule,
    LoggerModule,
    RequestContextModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
