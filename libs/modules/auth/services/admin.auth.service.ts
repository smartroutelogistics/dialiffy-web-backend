import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { AdminsService } from '@/libs/modules/admins/admins.service';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { SignJWTInput } from '@/libs/common/types/sign-jwt.input.type';
import { AdminRefreshTokensService } from '@/libs/modules/refresh-tokens/services/admin.refresh-tokens.service';
import { UAPayload } from '@/libs/modules/refresh-tokens/types/refresh-token-payload.type';
import { LoginDto } from '../dtos/login.dto';
import { AdminProfileSerializer } from '../serializers/admin-profile.serializer';
import {
  MobileLoginResponse,
  MobileRefreshResponse,
  WebLoginResponse,
  WebRefreshResponse,
} from '../types/login.response.type';
import { AbstractAuthService } from './abstract.auth.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class AdminAuthService extends AbstractAuthService {
  constructor(
    private readonly jwtService: JwtService,
    protected readonly configService: ConfigService<TAllConfig>,
    private readonly adminService: AdminsService,
    private readonly adminRefreshTokenService: AdminRefreshTokensService,
    private readonly loggerService: LoggerService,
  ) {
    super(configService, {
      refreshTokenPath: '/auth/admin',
    });
  }

  async webLogin(
    loginPayload: LoginDto,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebLoginResponse> {
    const { email: inputEmail, password: inputPassword } = loginPayload;
    const admin = await this.adminService.validateLoginDetails(
      inputEmail,
      inputPassword,
    );

    const { refreshCookieExpiryDateTime } = this.getCookiesExpiryDateTime();
    const refreshToken = await this.adminRefreshTokenService.legacyIssueRefreshToken({
      ...uaPayload,
      user: admin._id.toHexString(),
      expiresAt: refreshCookieExpiryDateTime,
      lineageId: undefined as any,
      parentTokenId: null,
      absoluteExpiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    });
    const refreshPayload = this.jwtService.decode(refreshToken) as { sub: string };

    const accessToken = this.jwtService.sign({
      sub: admin._id.toHexString(),
      role: UserRole.ADMIN,
      email: admin.email,
      tokenVersion: 0,
      sessionId: refreshPayload.sub,
    } satisfies SignJWTInput);

    this.setAuthCookies({ refreshToken }, response);

    const adminProfile = await this.adminService.getProfile(
      admin._id.toHexString(),
    );

    return {
      user: adminProfile,
      token: accessToken,
      tokenExpiresIn: this.configService.get('jwt.expiresIn', { infer: true }),
    };
  }

  async refreshWeb(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebRefreshResponse> {
    const { refreshCookieExpiryDateTime } = this.getCookiesExpiryDateTime();
    const refreshToken =
      await this.adminRefreshTokenService.legacyRegenerateRefreshToken(
        refreshTokenId,
        {
          ...uaPayload,
          user: userId,
          expiresAt: refreshCookieExpiryDateTime,
          lineageId: undefined as any,
          parentTokenId: null,
          absoluteExpiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        },
      );
    const refreshPayload = this.jwtService.decode(refreshToken) as { sub: string };
    this.setAuthCookies({ refreshToken }, response);
    const admin = await this.adminService.getProfile(userId);
    const accessToken = this.jwtService.sign({
      sub: userId,
      role: UserRole.ADMIN,
      email: admin.email,
      tokenVersion: 0,
      sessionId: refreshPayload.sub,
    } satisfies SignJWTInput);
    return {
      tokenExpiresIn: this.configService.get('jwt.expiresIn', { infer: true }),
      token: accessToken,
      user: admin,
    };
  }

  async refreshMobile(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
  ): Promise<MobileRefreshResponse> {
    const { refreshCookieExpiryDateTime } = this.getCookiesExpiryDateTime();
    const refreshToken =
      await this.adminRefreshTokenService.legacyRegenerateRefreshToken(
        refreshTokenId,
        {
          ...uaPayload,
          user: userId,
          expiresAt: refreshCookieExpiryDateTime,
          lineageId: undefined as any,
          parentTokenId: null,
          absoluteExpiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        },
      );
    const refreshPayload = this.jwtService.decode(refreshToken) as { sub: string };
    const admin = await this.adminService.getProfile(userId);
    const accessToken = this.jwtService.sign({
      sub: userId,
      role: UserRole.ADMIN,
      email: admin.email,
      tokenVersion: 0,
      sessionId: refreshPayload.sub,
    } satisfies SignJWTInput);
    return {
      refreshToken,
      accessToken,
    };
  }

  async logoutWeb(refreshTokenId: string, response: Response): Promise<void> {
    try {
      await this.adminRefreshTokenService.revokeRefreshToken(refreshTokenId);
    } catch (error) {
      this.loggerService.error(
        error?.message || 'user logout failed',
        error?.stack,
        'Logout',
        error?.status || 500,
        error,
      );
    } finally {
      /* clear the cookies even if the revokeRefreshToken() operation fails */
      this.clearAuthCookies(response);
    }
  }

  logoutMobile(refreshTokenId: string): Promise<void> {
    return this.adminRefreshTokenService.revokeRefreshToken(refreshTokenId);
  }

  async getProfile(id: string): Promise<AdminProfileSerializer> {
    return this.adminService.getProfile(id);
  }
}
