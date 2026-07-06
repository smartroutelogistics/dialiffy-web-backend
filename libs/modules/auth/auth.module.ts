import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminsModule } from '@/libs/modules/admins/admins.module';
import { loginThrottlerConfig } from '@/libs/common/configs/throttling/login-throttler-config';
import { LoginThrottlerGuard } from '@/libs/common/guards/login-throttle.guard';
import { RefreshTokensModule } from '@/libs/modules/refresh-tokens/refresh-tokens.module';
import { UsersModule } from '@/libs/modules/users/users.module';
import { AdminAuthController } from './controllers/admin.auth.controller';
import { UserAuthController } from './controllers/user.auth.controller';
import { AdminAuthService } from './services/admin.auth.service';
import { UserAuthService } from './services/user.auth.service';
import { JwtRefreshStrategy } from './strategies/jwt-refresh.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { EmailModule } from '@/libs/modules/email/email.module';
import { JwtEmailStrategy } from './strategies/jwt-email.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { LoginHistoryModule } from '@/libs/modules/login-history/login-history.module';

@Module({
  controllers: [AdminAuthController, UserAuthController],
  providers: [
    AdminAuthService,
    UserAuthService,
    JwtStrategy,
    JwtRefreshStrategy,
    JwtEmailStrategy,
    GoogleStrategy,
    {
      provide: APP_GUARD,
      useClass: LoginThrottlerGuard,
    },
  ],
  imports: [
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('jwt.secret'),
        signOptions: {
          expiresIn: `${configService.getOrThrow<number>('jwt.expiresIn')}s`, // using the 's' suffix to indicate seconds
        },
      }),
      inject: [ConfigService],
    }),
    ThrottlerModule.forRootAsync(loginThrottlerConfig),
    AdminsModule,
    UsersModule,
    RefreshTokensModule,
    EmailModule,
    LoginHistoryModule,
  ],
  exports: [UserAuthService],
})
export class AuthModule {}
