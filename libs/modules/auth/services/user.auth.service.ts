import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { RedisService } from '@/libs/common/modules/redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { EmailService } from '@/libs/modules/email/email.service';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { AuthProvider } from '@/libs/common/enums/auth-provider.enum';
import {
  SignEmailVerificationJWTInput,
  SignJWTInput,
} from '@/libs/common/types/sign-jwt.input.type';
import { UserRefreshTokensService } from '@/libs/modules/refresh-tokens/services/user.refresh-tokens.service';
import { UAPayload } from '@/libs/modules/refresh-tokens/types/refresh-token-payload.type';
import { UsersService } from '@/libs/modules/users/users.service';
import { LoginDto } from '../dtos/login.dto';
import { RegisterUserDto } from '../dtos/register-user.dto';
import { UserProfileSerializer } from '../serializers/user-profile.serializer';
import {
  MobileRefreshResponse,
  TwoFactorRequiredResponse,
  WebLoginResponse,
  WebRefreshResponse,
} from '../types/login.response.type';
import { AbstractAuthService } from './abstract.auth.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { plainToClass } from 'class-transformer';
import { JWTEmailVerificationPayload } from '@/libs/common/types/jwt-email-verification.type';
import { SetNewPasswordDto } from '../dtos/set-new-password.dto';
import {
  RequestUser,
  RequestUserForEmailVerification,
} from '@/libs/common/types/request-user.type';
import { AuthErrors } from '../enums/auth.errors.enum';
import { GoogleUser } from '../strategies/google.strategy';
import { Types } from 'mongoose';
import { LoginHistoryService } from '@/libs/modules/login-history/login-history.service';
import { LoginHistoryEvent } from '@/libs/common/enums/login-history-event.enum';
import { SessionListItem } from '../dtos/sessions-list.dto';
import { LoginHistoryQueryDto } from '@/libs/modules/login-history/dtos/login-history-query.dto';
import { LoginHistoryDocument } from '@/libs/schemas/login-history.schema';

@Injectable()
export class UserAuthService extends AbstractAuthService {
  constructor(
    private readonly jwtService: JwtService,
    protected readonly configService: ConfigService<TAllConfig>,
    private readonly userService: UsersService,
    private readonly userRefreshTokenService: UserRefreshTokensService,
    private readonly emailService: EmailService,
    private readonly loggerService: LoggerService,
    private readonly redisService: RedisService,
    private readonly loginHistoryService: LoginHistoryService,
  ) {
    super(configService, {
      refreshTokenPath: '/auth',
    });
  }

  createVerificationLink(
    verificationToken: string,
    type: JWTEmailVerificationPayload['type'],
  ) {
    const isProduction =
      this.configService.get('app.env', { infer: true }) === 'production';
    const frontEndDomain = isProduction
      ? this.configService.get('app.frontendDomain', { infer: true })
      : this.configService.get('app.localFrontendDomain', { infer: true });
    const pathName =
      type === 'email-verification' ? 'verify-email' : 'create-new-password';
    const verificationLink = `${frontEndDomain}/${pathName}?token=${verificationToken}`;
    this.loggerService.log('Verification link created', 'auth', {
      verificationLink,
      for: type,
    });
    return verificationLink;
  }
async registerUserWithOutEmailVerification(
  userData: RegisterUserDto
): Promise<UserProfileSerializer> {
  return this.userService.registerWithOutVerification(userData);
}

  async register(userData: RegisterUserDto): Promise<UserProfileSerializer> {
    const { email } = userData;
    const registeredData = await this.userService.register(userData);

    if (!(registeredData instanceof UserProfileSerializer)) {
      const verificationToken = await this.generateEmailVerificationToken(
        registeredData.id.toHexString(),
        email,
        'email-verification',
        registeredData.role,
      );

      // Send verification email
      await this.emailService.sendEmail(
        email,
        'Verify your email address',
        'registration',
        {
          name: userData.firstName + ' ' + userData.lastName,
          link: this.createVerificationLink(
            verificationToken,
            'email-verification',
          ),
        },
      );
      throw new UnprocessableEntityException({
        message: registeredData.message,
        type: registeredData.type,
      });
    }
    const verificationToken = await this.generateEmailVerificationToken(
      registeredData._id,
      email,
      'email-verification',
      registeredData.role,
    );

    // Send verification email
    await this.emailService.sendEmail(
      email,
      'Verify your email address',
      'registration',
      {
        name: userData.firstName + ' ' + userData.lastName,
        link: this.createVerificationLink(
          verificationToken,
          'email-verification',
        ),
      },
    );
    return registeredData;
  }
  
  async webLogin(
    loginPayload: LoginDto,
    uaPayload: UAPayload,
    response: Response,
    channel: 'web' | 'mobile' = 'web',
  ): Promise<WebLoginResponse | TwoFactorRequiredResponse> {
    const { email: inputEmail, password: inputPassword } = loginPayload;
    this.loggerService.log('User tried to login', 'auth', { email: inputEmail });

    let user;
    try {
      user = await this.userService.validateUserLoginDetails(inputEmail, inputPassword);
    } catch (error) {
      const candidate = await this.userService.findByEmail(inputEmail);
      if (candidate) {
        await this.loginHistoryService.log({
          userId: candidate._id.toHexString(),
          eventType: LoginHistoryEvent.FAILED_LOGIN,
          ipAddress: uaPayload.ipAddress ?? 'unknown',
          userAgent: uaPayload.userAgent ?? 'unknown',
          browser: uaPayload.browser,
          os: uaPayload.os,
          channel,
          success: false,
          failureReason: 'invalid_credentials_or_unverified',
        });
      }
      throw error;
    }

    if (user.isTwoFactorEnabled) {
      const tempToken = this.jwtService.sign(
        {
          sub: (user as any)._id.toString(),
          email: user.email,
          role: user.role,
          type: '2fa-pending',
        },
        {
          secret: this.configService.get('jwt.twoFactorSecret', { infer: true }),
          expiresIn: `${this.configService.get('jwt.twoFactorExpiresIn', { infer: true })}s`,
        },
      );
      return { requiresTwoFactor: true, tempToken };
    }

    const result = await this.authenticateUser(
      plainToClass(UserProfileSerializer, user, { excludeExtraneousValues: true }),
      uaPayload,
      response,
    );

    await this.loginHistoryService.log({
      userId: user._id.toHexString(),
      eventType: LoginHistoryEvent.LOGIN,
      ipAddress: uaPayload.ipAddress ?? 'unknown',
      userAgent: uaPayload.userAgent ?? 'unknown',
      browser: uaPayload.browser,
      os: uaPayload.os,
      channel,
      success: true,
    });

    return result;
  }

  async authenticateUserById(
    userId: string,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebLoginResponse> {
    const user = await this.userService.getUserProfile(userId);
    return this.authenticateUser(user, uaPayload, response);
  }

  async googleLogin(
    googleUser: GoogleUser,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebLoginResponse> {
    this.loggerService.log('User trying to login with Google', 'auth', {
      email: googleUser.email,
    });

    const user = await this.userService.findOrCreateOAuthUser({
      email: googleUser.email,
      firstName: googleUser.firstName,
      lastName: googleUser.lastName,
      providerId: googleUser.providerId,
      profilePicture: googleUser.picture,
      authProvider: AuthProvider.GOOGLE,
    });

    return this.authenticateUser(user, uaPayload, response);
  }

  getGoogleRedirectUrl(): string {
    const isProduction =
      this.configService.get('app.env', { infer: true }) === 'production';
    return isProduction
      ? this.configService.get('oauth.google.prod_redirect_uri', { infer: true })
      : this.configService.get('oauth.google.local_redirect_uri', { infer: true });
  }

  setNewPassword(
    dto: SetNewPasswordDto,
    userId: string,
    options: {
      keepRefreshTokenId?: string;
      uaPayload?: UAPayload;
      channel?: 'web' | 'mobile';
    } = {},
  ) {
    const { password, confirmPassword } = dto;
    if (password !== confirmPassword) {
      throw new UnprocessableEntityException({
        message: 'Passwords do not match',
      });
    }
    return this.userService.updatePassword(userId, password, {
      keepRefreshTokenId: options.keepRefreshTokenId,
      uaPayload: options.uaPayload,
      channel: options.channel,
    });
  }

  async setNewPasswordKeepingCurrentSession(
    dto: SetNewPasswordDto,
    user: RequestUser,
    uaPayload: UAPayload,
    channel: 'web' | 'mobile',
    response: Response,
  ): Promise<WebRefreshResponse> {
    await this.setNewPassword(dto, user.id, {
      keepRefreshTokenId: user.sessionId,
      uaPayload,
      channel,
    });
    const tokenVersion = (await this.userService.getTokenVersion(user.id)) ?? 0;
    const accessToken = this.jwtService.sign({
      sub: user.id,
      role: user.role,
      email: user.email,
      tokenVersion,
      sessionId: user.sessionId,
    } satisfies SignJWTInput);
    return {
      user: await this.userService.getUserProfile(user.id),
      token: accessToken,
      tokenExpiresIn: this.configService.get('jwt.expiresIn', { infer: true }),
    };
  }

  async logoutOtherSessions(
    user: RequestUser,
    uaPayload: UAPayload,
    channel: 'web' | 'mobile',
    _response: Response | undefined,
  ): Promise<{ token: string; tokenExpiresIn: number }> {
    const kicked = await this.userRefreshTokenService.revokeAllForUserExcept(
      user.id,
      user.sessionId,
    );
    await this.userService.bumpTokenVersion(user.id);

    for (const row of kicked) {
      await this.loginHistoryService.log({
        userId: user.id,
        refreshTokenId: (row._id as Types.ObjectId).toString(),
        lineageId: (row.lineageId as Types.ObjectId).toString(),
        eventType: LoginHistoryEvent.LOGGED_OUT_OTHER_SESSIONS,
        ipAddress: uaPayload.ipAddress ?? 'unknown',
        userAgent: uaPayload.userAgent ?? 'unknown',
        browser: uaPayload.browser,
        os: uaPayload.os,
        channel,
        success: true,
      });
    }

    const tokenVersion = (await this.userService.getTokenVersion(user.id)) ?? 0;
    const accessToken = this.jwtService.sign({
      sub: user.id,
      role: user.role,
      email: user.email,
      tokenVersion,
      sessionId: user.sessionId,
    } satisfies SignJWTInput);

    return {
      token: accessToken,
      tokenExpiresIn: this.configService.get('jwt.expiresIn', { infer: true }),
    };
  }

  async authenticateUser(
    user: UserProfileSerializer,
    uaPayload: UAPayload,
    response: Response,
  ) {
    const userDoc = await this.userService.getUserProfile(user._id);
    const tokenVersion = (await this.userService.getTokenVersion(user._id)) ?? 0;
    const { refreshCookieExpiryDateTime } = this.getCookiesExpiryDateTime();

    const absoluteCapDays = this.configService.getOrThrow('auth', {
      infer: true,
    }).absoluteCapDays;
    const absoluteExpiresAt = new Date(
      Date.now() + absoluteCapDays * 24 * 3600 * 1000,
    );

    const { row, refreshToken } =
      await this.userRefreshTokenService.issueInitialRefreshToken({
        ...uaPayload,
        user: user._id,
        expiresAt: refreshCookieExpiryDateTime,
        lineageId: undefined as unknown as Types.ObjectId,
        parentTokenId: null,
        absoluteExpiresAt,
      });

    const accessToken = this.jwtService.sign({
      sub: user._id,
      role: user.role,
      email: user.email,
      tokenVersion,
      sessionId: row._id.toString(),
    } satisfies SignJWTInput);

    this.setAuthCookies({ refreshToken }, response);

    return {
      user: userDoc,
      token: accessToken,
      tokenExpiresIn: this.configService.get('jwt.expiresIn', { infer: true }),
    };
  }

  async resendVerifyEmail(
    email: string,
    type: JWTEmailVerificationPayload['type'],
    options: { skipRateLimit?: boolean } = {},
  ) {
    const user = await this.userService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException({
        message: 'User with this email does not exists',
        type: AuthErrors.USER_NOT_EXISTS,
      });
    }

    if (type === 'email-verification' && user.isEmailVerified) {
      throw new UnprocessableEntityException({
        message: 'Your email is already verified',
        type: AuthErrors.USER_ALREADY_VERIFIED,
      });
    }

    if (!options.skipRateLimit) {
      await this.enforceVerificationResendLimit(email, type);
    }

    const verificationToken = await this.generateEmailVerificationToken(
      user._id.toHexString(),
      email,
      type,
      user.role,
    );
    await this.emailService.sendEmail(
      email,
      `Resend: ${type === 'email-verification' ? 'Verify your email address' : 'Click here to reset your password'}`,
      'registration',
      {
        name: user.firstName + ' ' + user.lastName,
        link: this.createVerificationLink(verificationToken, type),
      },
    );

    return {
      message: `A verification link has been sent to ${email}. Please check your inbox.`,
    };
  }

  private async enforceVerificationResendLimit(
    email: string,
    type: JWTEmailVerificationPayload['type'],
  ) {
    const MAX_PER_WINDOW = 3;
    const WINDOW_SECONDS = 300;
    const key = `auth:resend:${type}:${email.toLowerCase()}`;

    const count = await this.redisService.incr(key);
    if (count === 1) {
      await this.redisService.expire(key, WINDOW_SECONDS);
    }

    if (count > MAX_PER_WINDOW) {
      const ttl = await this.redisService.ttl(key);
      const retryAfter = ttl > 0 ? ttl : WINDOW_SECONDS;
      throw new HttpException(
        {
          message: `Too many requests. Try again in ${Math.ceil(retryAfter / 60)} minute${retryAfter > 60 ? 's' : ''}.`,
          type: 'RATE_LIMITED',
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async verifyEmail(
    user: RequestUserForEmailVerification,
    uaPayload: UAPayload,
    response: Response,
  ) {
    //if user already verified
    if (user.isEmailVerified) {
      return {
        message: `The user is already verified`,
        type: AuthErrors.USER_ALREADY_VERIFIED,
        email: user.email,
      };
    }

    //if token is expired
    if (user.exp * 1000 <= Date.now()) {
      await this.resendVerifyEmail(user.email, user.type, { skipRateLimit: true });
      return {
        message: `Your verification link have expired. A new link is sent to your email`,
        type: AuthErrors.VERIFICATION_LINK_EXPIRED,
        email: user.email,
      };
    }

    //verifying the user
    const updatedUser = await this.userService.update(user.sub, {
      isEmailVerified: true,
    });

    return this.authenticateUser(
      plainToClass(UserProfileSerializer, updatedUser, {
        excludeExtraneousValues: true,
      }),
      uaPayload,
      response,
    );
  }

  async generateEmailVerificationToken(
    userId: string,
    email: string,
    type: JWTEmailVerificationPayload['type'],
    role: UserRole,
  ): Promise<string> {
    const payload: SignEmailVerificationJWTInput = {
      sub: userId,
      email,
      type,
      role,
    };
    return this.jwtService.signAsync(payload, {
      secret: this.configService.get('jwt.emailVerificationSecret', {
        infer: true,
      }),
      expiresIn: `${this.configService.get('jwt.emailVerifyExpiresIn', {
        infer: true,
      })}s`,
    });
  }

  async forgotPassword(email: string) {
    const isUser = await this.userService.findByEmail(email);
    if (!isUser) {
      throw new UnprocessableEntityException({
        message: 'User with this email does not exists',
      });
    }
    const verificationToken = await this.generateEmailVerificationToken(
      isUser._id.toHexString(),
      email,
      'reset-password',
      isUser.role,
    );

    // Send verification email
    await this.emailService.sendEmail(
      email,
      'Click the link below to verify your password',
      'forgot-password',
      {
        email,
        link: this.createVerificationLink(verificationToken, 'reset-password'),
      },
    );

    return {
      message: `A verification link has been sent to your ${email} . Please check your inbox.`,
    };
  }

  async refreshWeb(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebRefreshResponse> {
    const result = await this.userRefreshTokenService.rotate({
      refreshTokenId,
      userId,
      refreshExpiresAt: this.getCookiesExpiryDateTime().refreshCookieExpiryDateTime,
      ...uaPayload,
    });
    return this.handleRotateResult(result, userId, uaPayload, response, 'web') as Promise<WebRefreshResponse>;
  }

  async refreshMobile(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
  ): Promise<MobileRefreshResponse> {
    const result = await this.userRefreshTokenService.rotate({
      refreshTokenId,
      userId,
      refreshExpiresAt: this.getCookiesExpiryDateTime().refreshCookieExpiryDateTime,
      ...uaPayload,
    });
    return this.handleRotateResult(
      result,
      userId,
      uaPayload,
      undefined,
      'mobile',
    ) as Promise<MobileRefreshResponse>;
  }

  private async handleRotateResult(
    result: Awaited<ReturnType<UserRefreshTokensService['rotate']>>,
    userId: string,
    uaPayload: UAPayload,
    response: Response | undefined,
    channel: 'web' | 'mobile',
  ): Promise<WebRefreshResponse | MobileRefreshResponse> {
    if (result.type === 'invalid') {
      throw new UnauthorizedException({ message: 'Invalid refresh token' });
    }
    if (result.type === 'theft') {
      await this.userService.bumpTokenVersion(result.userId);
      await this.loginHistoryService.log({
        userId: result.userId,
        lineageId: result.lineageId,
        eventType: LoginHistoryEvent.TOKEN_THEFT_DETECTED,
        ipAddress: uaPayload.ipAddress ?? 'unknown',
        userAgent: uaPayload.userAgent ?? 'unknown',
        browser: uaPayload.browser,
        os: uaPayload.os,
        channel,
        success: false,
        failureReason: 'refresh_token_reuse_after_grace',
      });
      throw new UnauthorizedException({ message: 'Session terminated' });
    }
    if (result.type === 'expired') {
      await this.loginHistoryService.log({
        userId: result.userId,
        lineageId: result.lineageId,
        eventType: LoginHistoryEvent.SESSION_EXPIRED,
        ipAddress: uaPayload.ipAddress ?? 'unknown',
        userAgent: uaPayload.userAgent ?? 'unknown',
        browser: uaPayload.browser,
        os: uaPayload.os,
        channel,
        success: false,
      });
      throw new UnauthorizedException({ message: 'Session expired' });
    }

    const row = result.type === 'rotated' ? result.newRow : result.existingChild;
    const refreshToken = result.refreshToken;

    const user = await this.userService.getUserProfile(userId);
    const tokenVersion = (await this.userService.getTokenVersion(userId)) ?? 0;
    const accessToken = this.jwtService.sign({
      sub: userId,
      role: user.role,
      email: user.email,
      tokenVersion,
      sessionId: row._id.toString(),
    } satisfies SignJWTInput);

    if (response) {
      this.setAuthCookies({ refreshToken }, response);
    }

    await this.loginHistoryService.log({
      userId,
      refreshTokenId: row._id.toString(),
      lineageId: row.lineageId.toString(),
      eventType: LoginHistoryEvent.TOKEN_REFRESH,
      ipAddress: uaPayload.ipAddress ?? 'unknown',
      userAgent: uaPayload.userAgent ?? 'unknown',
      browser: uaPayload.browser,
      os: uaPayload.os,
      channel,
      success: true,
    });

    if (response) {
      return {
        user,
        token: accessToken,
        tokenExpiresIn: this.configService.get('jwt.expiresIn', { infer: true }),
      };
    }
    return {
      refreshToken,
      accessToken,
    };
  }

  async logoutWeb(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<void> {
    try {
      await this.userRefreshTokenService.revokeRefreshToken(refreshTokenId);
      await this.loginHistoryService.log({
        userId,
        refreshTokenId,
        eventType: LoginHistoryEvent.LOGOUT,
        ipAddress: uaPayload.ipAddress ?? 'unknown',
        userAgent: uaPayload.userAgent ?? 'unknown',
        browser: uaPayload.browser,
        os: uaPayload.os,
        channel: 'web',
        success: true,
      });
    } catch (error) {
      console.error(error);
    } finally {
      this.clearAuthCookies(response);
    }
  }

  async logoutMobile(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
  ): Promise<void> {
    await this.userRefreshTokenService.revokeRefreshToken(refreshTokenId);
    await this.loginHistoryService.log({
      userId,
      refreshTokenId,
      eventType: LoginHistoryEvent.LOGOUT,
      ipAddress: uaPayload.ipAddress ?? 'unknown',
      userAgent: uaPayload.userAgent ?? 'unknown',
      browser: uaPayload.browser,
      os: uaPayload.os,
      channel: 'mobile',
      success: true,
    });
  }

  async listSessions(user: RequestUser): Promise<SessionListItem[]> {
    const rows = await this.userRefreshTokenService.listActiveForUser(user.id);
    return rows.map((r) => {
      const created = (r as { createdAt?: Date }).createdAt;
      const lastActivity = r.lastActivityAt ?? created ?? new Date();
      return {
        sessionId: (r._id as Types.ObjectId).toString(),
        browser: r.browser,
        os: r.os,
        userAgent: r.userAgent,
        ipAddress: r.ipAddress,
        createdAt: created ?? lastActivity,
        lastActivityAt: lastActivity,
        isCurrent: (r._id as Types.ObjectId).toString() === user.sessionId,
      };
    });
  }

  async listLoginHistory(
    userId: string,
    query: LoginHistoryQueryDto,
  ): Promise<LoginHistoryDocument[]> {
    return this.loginHistoryService.listForUser(userId, {
      limit: query.limit ?? 50,
      before: query.before,
    });
  }

  async getProfile(id: string): Promise<UserProfileSerializer> {
    return this.userService.getUserProfile(id);
  }
}
