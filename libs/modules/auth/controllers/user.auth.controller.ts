import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { ApiRefreshTokenHeader } from '@/libs/common/decorators/swagger/api.refresh-token.header.decorator';
import { SkipGlobalThrottler } from '@/libs/common/decorators/throttling/skip-global-throttler.decorator';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { RefreshRequestUser } from '@/libs/common/types/refresh-request-user.type';
import {
  RequestUser,
  RequestUserForEmailVerification,
} from '@/libs/common/types/request-user.type';
import { AllowRoles } from '../decorators/allow-roles.decorator';
import { LoginDto } from '../dtos/login.dto';
import { RegisterUserDto } from '../dtos/register-user.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { JwtRefreshAuthGuard } from '../guards/jwt-refresh.auth.guard';
import { RBACGuard } from '../guards/rbac.guard';
import { GoogleAuthGuard } from '../guards/google-auth.guard';
import { UserProfileSerializer } from '../serializers/user-profile.serializer';
import { UserAuthService } from '../services/user.auth.service';
import { TwoFactorRequiredResponse, WebLoginResponse } from '../types/login.response.type';
import { AbstractAuthController } from './abstract.auth.controller';
import { ResendEmailDto } from '../dtos/resend-email.dto';
import { SetNewPasswordDto } from '../dtos/set-new-password.dto';
import { JwtEmailGuard } from '../guards/jwt-email.guard';
import { VerificationTypeGuard } from '../guards/verification-type.guard';
import { AuthErrors } from '../enums/auth.errors.enum';
import { ChangePasswordDto } from '../dtos/change-password.dto';
import { UsersService } from '@/libs/modules/users/users.service';
import { GoogleUser } from '../strategies/google.strategy';
import { SessionListItem } from '../dtos/sessions-list.dto';
import { LoginHistoryQueryDto } from '@/libs/modules/login-history/dtos/login-history-query.dto';

@ApiTags('auth (users)')
@Controller('auth')
export class UserAuthController extends AbstractAuthController {
  constructor(
    private readonly userAuthService: UserAuthService,
    private readonly usersService: UsersService,
  ) {
    super();
  }

  @Post('register')
  async register(
    @Body() userData: RegisterUserDto,
  ): Promise<UserProfileSerializer> {
    return this.userAuthService.register(userData);
  }

  @Post('register-no-verification')
  async registerNoVerification(
    @Body() userData: RegisterUserDto,
  ): Promise<UserProfileSerializer> {
    return this.userAuthService.registerUserWithOutEmailVerification(userData);
  }
  @Post('login')
  @SkipGlobalThrottler()
  async webLogin(
    @Body() loginData: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebLoginResponse | TwoFactorRequiredResponse> {
    const uaPayload = this.getUaPayload(req);
    const channel = req.cookies?.RefreshToken !== undefined ? 'web' : 'web';
    return this.userAuthService.webLogin(loginData, uaPayload, res, channel);
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  async googleAuth() {
    // This endpoint initiates the Google OAuth flow
    // The guard will redirect to Google's OAuth page
  }

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async googleAuthCallback(
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const googleUser = req.user as GoogleUser;
    const uaPayload = this.getUaPayload(req);

    const loginResponse = await this.userAuthService.googleLogin(
      googleUser,
      uaPayload,
      res,
    );

    // Get the frontend redirect URL
    const redirectUrl = this.userAuthService.getGoogleRedirectUrl();

    // Redirect to frontend with token in query params
    return res.redirect(
      `${redirectUrl}?token=${loginResponse.token}&expiresIn=${loginResponse.tokenExpiresIn}`,
    );
  }

  @Post('verify-email')
  @UseGuards(JwtEmailGuard, VerificationTypeGuard('email-verification'))
  async verifyEmail(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = req.user as RequestUserForEmailVerification;
    const uaPayload = this.getUaPayload(req);
    return this.userAuthService.verifyEmail(user, uaPayload, res);
  }

  @Post('resend-verify-email')
  async resendVerifyEmail(@Body() { email, type }: ResendEmailDto) {
    return this.userAuthService.resendVerifyEmail(email, type);
  }

  @Post('set-new-password')
  @UseGuards(JwtEmailGuard, VerificationTypeGuard('reset-password'))
  async setNewPassword(
    @Req() req: Request,
    @Body() dto: SetNewPasswordDto,
  ) {
    const { sub, exp, email } = req.user as RequestUserForEmailVerification;
    if (exp * 1000 <= Date.now()) {
      await this.userAuthService.resendVerifyEmail(email, 'reset-password', { skipRateLimit: true });
      throw new UnprocessableEntityException({
        message: `Your reset password link is expired. A new link is sent to your email`,
        type: AuthErrors.VERIFICATION_LINK_EXPIRED,
        data: { email },
      });
    }
    const uaPayload = this.getUaPayload(req);
    const channel = req.cookies?.RefreshToken ? 'web' : 'mobile';
    return this.userAuthService.setNewPassword(dto, sub, {
      keepRefreshTokenId: undefined,
      uaPayload,
      channel,
    });
  }

  @ApiBearerAuth()
  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @GetUser() user: RequestUser,
    @Body() { oldPassword, ...rest }: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.usersService.validateOldPassword(user.id, oldPassword);
    const uaPayload = this.getUaPayload(req);
    const channel = req.cookies?.RefreshToken ? 'web' : 'mobile';
    return this.userAuthService.setNewPasswordKeepingCurrentSession(
      rest,
      user,
      uaPayload,
      channel,
      res,
    );
  }

  @ApiBearerAuth()
  @Post('sessions/logout-others')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logoutOtherSessions(
    @GetUser() user: RequestUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const uaPayload = this.getUaPayload(req);
    const channel = req.cookies?.RefreshToken ? 'web' : 'mobile';
    return this.userAuthService.logoutOtherSessions(user, uaPayload, channel, res);
  }

  @Post('forgot-password')
  forgotPassword(@Body() { email }: ResendEmailDto) {
    return this.userAuthService.forgotPassword(email);
  }

  @Post('refresh')
  @UseGuards(JwtRefreshAuthGuard)
  @HttpCode(HttpStatus.OK)
  async refreshWeb(
    @GetUser() user: RefreshRequestUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const uaPayload = this.getUaPayload(req);
    return this.userAuthService.refreshWeb(
      user.refreshTokenId,
      user.userId,
      uaPayload,
      res,
    );
  }

  @Post('logout')
  @UseGuards(JwtRefreshAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  logoutWeb(
    @GetUser() user: RefreshRequestUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const uaPayload = this.getUaPayload(req);
    return this.userAuthService.logoutWeb(user.refreshTokenId, user.userId, uaPayload, res);
  }

  @ApiBearerAuth()
  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  async listSessions(@GetUser() user: RequestUser): Promise<SessionListItem[]> {
    return this.userAuthService.listSessions(user);
  }

  @ApiBearerAuth()
  @Get('login-history')
  @UseGuards(JwtAuthGuard)
  async listLoginHistory(
    @GetUser() user: RequestUser,
    @Query() query: LoginHistoryQueryDto,
  ) {
    return this.userAuthService.listLoginHistory(user.id, query);
  }

  @ApiBearerAuth()
  @Post('verify-access')
  @AllowRoles(UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @UseGuards(JwtAuthGuard, RBACGuard)
  verifyAccess(@Req() req: Request) {
    const { id } = req.user as RequestUser;
    return this.userAuthService.getProfile(id);
  }

  @Get('profile')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RBACGuard)
  @AllowRoles(UserRole.USER)
  getProfile(@GetUser() user: RequestUser): Promise<UserProfileSerializer> {
    return this.usersService.getUserProfile(user.id);
  }
}
