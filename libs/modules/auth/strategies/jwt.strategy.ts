import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { JWTPayload } from '@/libs/common/types/jwt-payload.type';
import { RequestUser } from '@/libs/common/types/request-user.type';
import { UsersService } from '@/libs/modules/users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    readonly configService: ConfigService<TAllConfig>,
    private readonly userService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('jwt.secret', { infer: true }),
    });
  }

  async validate(payload: JWTPayload): Promise<RequestUser> {
    if (
      !payload.sub ||
      !payload.sessionId ||
      payload.tokenVersion === undefined ||
      (payload.role !== UserRole.USER &&
        payload.role !== UserRole.ADMIN &&
        payload.role !== UserRole.SUPER_ADMIN)
    ) {
      throw new UnauthorizedException({
        message: 'your token is invalid or tampered',
      });
    }

    if (payload.role === UserRole.USER || payload.role === UserRole.ADMIN) {
      const currentVersion = await this.userService.getTokenVersion(payload.sub);
      if (currentVersion === null || currentVersion !== payload.tokenVersion) {
        throw new UnauthorizedException({
          message: 'session no longer valid',
        });
      }
    }

    return {
      id: payload.sub,
      role: payload.role,
      email: payload.email,
      companyId: payload.companyId,
      sessionId: payload.sessionId,
    };
  }
}
