import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '@/libs/common/enums/user-role.enum';

export type TwoFactorPendingPayload = {
  sub: string;
  email: string;
  role: UserRole;
  type: '2fa-pending';
  iat: number;
  exp: number;
};

export type TwoFactorPendingUser = {
  id: string;
  email: string;
  role: UserRole;
};

@Injectable()
export class Jwt2faPendingStrategy extends PassportStrategy(Strategy, 'jwt-2fa-pending') {
  constructor(readonly configService: ConfigService<TAllConfig>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('jwt.twoFactorSecret', { infer: true }),
    });
  }

  async validate(payload: TwoFactorPendingPayload): Promise<TwoFactorPendingUser> {
    if (!payload.sub || payload.type !== '2fa-pending') {
      throw new UnauthorizedException({
        message: 'Invalid 2FA verification token',
      });
    }
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}
