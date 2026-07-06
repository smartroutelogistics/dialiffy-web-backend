import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { JWTRefreshPayload } from '@/libs/common/types/jwt-refresh.payload.type';
import { RefreshRequestUser } from '@/libs/common/types/refresh-request-user.type';
import { CookieKey } from '../enums/cookie-key.enum';
import { CustomHeader } from '../enums/custom-header.enum';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(readonly configService: ConfigService<TAllConfig>) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) =>
          request.cookies?.[CookieKey.RefreshToken] as string,
        ExtractJwt.fromHeader(CustomHeader.RefreshToken),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get('jwt.refreshTokenSecret', { infer: true }),
    });
  }

  validate(payload: JWTRefreshPayload): RefreshRequestUser {
    return {
      refreshTokenId: payload.sub,
      userId: payload.userId,
      role: payload.role,
      lineageId: payload.lineageId,
    };
  }
}
