import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { AuthModule } from '@/libs/modules/auth/auth.module';
import { Jwt2faPendingStrategy } from '@/libs/modules/auth/strategies/jwt-2fa-pending.strategy';
import { TwoFactorService } from './two-factor.service';
import { TwoFactorController } from './two-factor.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService<TAllConfig>) => ({
        secret: configService.get('jwt.twoFactorSecret', { infer: true }),
        signOptions: {
          expiresIn: `${configService.get('jwt.twoFactorExpiresIn', { infer: true })}s`,
        },
      }),
      inject: [ConfigService],
    }),
    AuthModule,
  ],
  controllers: [TwoFactorController],
  providers: [TwoFactorService, Jwt2faPendingStrategy],
  exports: [TwoFactorService],
})
export class TwoFactorModule {}
