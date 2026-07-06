import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { CustomCookieOptions } from '@/libs/common/types/custom-cookie.options.type';
import { UAPayload } from '@/libs/modules/refresh-tokens/types/refresh-token-payload.type';
import { DEFAULT_COOKIE_OPTIONS } from '../constants/default-cookie-options';
import { LoginDto } from '../dtos/login.dto';
import { CookieKey } from '../enums/cookie-key.enum';
import { AdminProfileSerializer } from '../serializers/admin-profile.serializer';
import { UserProfileSerializer } from '../serializers/user-profile.serializer';
import {
  MobileRefreshResponse,
  TwoFactorRequiredResponse,
  WebLoginResponse,
  WebRefreshResponse,
} from '../types/login.response.type';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

export abstract class AbstractAuthService {
  protected cookieConfig = DEFAULT_COOKIE_OPTIONS;

  constructor(
    protected readonly configService: ConfigService<TAllConfig>,
    protected cookieOpts: CustomCookieOptions,
  ) {
    this.cookieConfig = {
      ...this.cookieConfig,
      ...cookieOpts,
    };
  }

  /**
   * handle web login process
   * @param loginPayload - Login credentials
   * @param uaPayload - User agent information
   * @param response - Express response object
   * @returns Promise<WebLoginResponse>
   */
  abstract webLogin(
    loginPayload: LoginDto,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebLoginResponse | TwoFactorRequiredResponse>;

  // /**
  //  * handle mobile login process
  //  * @param loginPayload - Login credentials
  //  * @param uaPayload - User agent information
  //  * @returns Promise<MobileLoginResponse>
  //  */
  // abstract mobileLogin(
  //   loginPayload: LoginDto,
  //   uaPayload: UAPayload,
  // ): Promise<MobileLoginResponse>;

  /**
   * handle web refresh process
   * @param refreshTokenId - ID of the refresh token
   * @param userId - ID of the user
   * @param uaPayload - User agent information
   * @param response - Express response object
   * @returns A promise that resolves to void, or void itself.
   */
  abstract refreshWeb(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebRefreshResponse> | void;

  /**
   * handle mobile refresh process
   * @param refreshTokenId - ID of the refresh token
   * @param userId - ID of the user
   * @param uaPayload - User agent information
   * @returns Promise<MobileRefreshResponse>
   */
  abstract refreshMobile(
    refreshTokenId: string,
    userId: string,
    uaPayload: UAPayload,
  ): Promise<MobileRefreshResponse>;

  /**
   * handle web logout process
   * @param refreshTokenId - ID of the refresh token
   * @param response - Express response object
   * @returns A promise that resolves to void, or void itself.
   */
  abstract logoutWeb(
    refreshTokenId: string,
    ...rest: unknown[]
  ): Promise<void> | void;

  abstract logoutMobile(
    refreshTokenId: string,
    ...rest: unknown[]
  ): Promise<void> | void;

  /**
   * get the profile of a user/admin
   * @param id - ID of the user/admin
   * @returns Promise<AdminProfileSerializer | UserProfileSerializer>
   */
  abstract getProfile(
    id: string,
  ): Promise<AdminProfileSerializer | UserProfileSerializer>;

  /**
   * get the expiry date and time for auth and refresh cookies
   * @returns an object with two properties: `authCookieExpiryDateTime` and `refreshCookieExpiryDateTime`
   */
  protected getCookiesExpiryDateTime(): {
    authCookieExpiryDateTime: Date;
    refreshCookieExpiryDateTime: Date;
  } {
    const authCookieExpiryDateTime = new Date();
    const authCookieExpiresIn = this.configService.getOrThrow('jwt.expiresIn', {
      infer: true,
    });
    authCookieExpiryDateTime.setSeconds(
      authCookieExpiryDateTime.getSeconds() + authCookieExpiresIn,
    );

    const refreshCookieExpiryDateTime = new Date();
    const refreshCookieExpiresIn = this.configService.getOrThrow(
      'jwt.refreshTokenExpiresIn',
      { infer: true },
    );
    refreshCookieExpiryDateTime.setSeconds(
      refreshCookieExpiryDateTime.getSeconds() + refreshCookieExpiresIn,
    );
    return { authCookieExpiryDateTime, refreshCookieExpiryDateTime };
  }

  /**
   * sets authentication cookies for access and refresh tokens.
   *
   * @param tokens - An object containing the access and refresh tokens.
   * @param response - Express response object to set the cookies on.
   *
   * - The access token cookie is configured with default cookie options and set to expire at the auth cookie expiry time.
   * - The refresh token cookie is configured with default cookie options but uses a specific path for the refresh token and expires at the refresh cookie expiry time.
   */
  protected setAuthCookies(
    tokens: {
      // accessToken: string;
      refreshToken: string;
    },
    response: Response,
  ): void {
    const { refreshToken } = tokens;
    const { refreshCookieExpiryDateTime } = this.getCookiesExpiryDateTime();
    // response.cookie(CookieKey.AccessToken, accessToken, {
    //   ...this.cookieConfig,
    //   expires: authCookieExpiryDateTime,
    // });
    response.cookie(CookieKey.RefreshToken, refreshToken, {
      ...this.cookieConfig,
      // path: this.cookieConfig.refreshTokenPath || this.cookieConfig.path,
      expires: refreshCookieExpiryDateTime,
    });
  }

  /**
   * clear the authentication cookies (access and refresh tokens) from the response object
   * @param response - Express response object
   */
  protected clearAuthCookies(response: Response): void {
    response.clearCookie(CookieKey.AccessToken);
    response.clearCookie(CookieKey.RefreshToken);
  }
}
