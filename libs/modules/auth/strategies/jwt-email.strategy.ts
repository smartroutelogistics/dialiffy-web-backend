import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AdminsService } from '@/libs/modules/admins/admins.service';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { JWTEmailVerificationPayload } from '@/libs/common/types/jwt-email-verification.type';
import { RequestUserForEmailVerification } from '@/libs/common/types/request-user.type';
import { UsersService } from '@/libs/modules/users/users.service';
import { User } from '@/libs/schemas/user.schema';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class JwtEmailStrategy extends PassportStrategy(Strategy, 'jwt-email') {
  constructor(
    readonly configService: ConfigService<TAllConfig>,
    private readonly userService: UsersService,
    private readonly adminService: AdminsService,
  ) {
    super({
      /*
        extract JWT from either:
        - cookie named 'AccessToken' (for web)
        - Authorization header with Bearer token (for mobile)
      */
      jwtFromRequest: ExtractJwt.fromBodyField('session'),
      ignoreExpiration: true,
      secretOrKey: configService.get('jwt.emailVerificationSecret', {
        infer: true,
      }),
    });
  }

  /**
   * validate whether the `id` from the JWT payload is valid or not
   * - useful for cases where the user is deleted/blocked after the token is issued
   *
   * #### NOTE:
   * Passport builds a `user` object based on the return value of the `validate()` method, and attaches it as a property `('user')` on the Request object.
   * @param payload
   * @returns RequestUser
   * @throws UnauthorizedException if the user is not found or is not active
   */
  async validate(
    payload: JWTEmailVerificationPayload,
  ): Promise<RequestUserForEmailVerification> {
    if (!payload.sub || !payload.role)
      throw new UnprocessableEntityException({
        message: 'Invalid token',
        type: 'INVALID_SIGNATURE',
      });

    let user: Partial<User> | undefined;
    if (payload.role === UserRole.USER || payload.role === UserRole.ADMIN) {
      user = await this.userService.validateUserId(payload.sub);
    } else if (payload.role === UserRole.SUPER_ADMIN) {
      await this.adminService.validateAdminId(payload.sub);
    }
    return {
      ...payload,
      isEmailVerified: user?.isEmailVerified ?? false,
    };
  }
}
