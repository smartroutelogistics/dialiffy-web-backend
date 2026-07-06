import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { MessagingGateway } from './messaging.gateway';
import { LoggerModule } from '@/libs/common/modules/logger/logger.module';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('jwt.secret'),
      }),
      inject: [ConfigService],
    }),
    LoggerModule,
  ],
  providers: [MessagingGateway],
  exports: [MessagingGateway],
})
export class MessagingGatewayModule {}
