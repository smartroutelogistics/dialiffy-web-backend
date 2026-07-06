import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { UAParser } from 'ua-parser-js';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { Jwt2faPendingGuard } from '@/libs/modules/auth/guards/jwt-2fa-pending.guard';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { RequestUser } from '@/libs/common/types/request-user.type';
import { TwoFactorPendingUser } from '@/libs/modules/auth/strategies/jwt-2fa-pending.strategy';
import { UserAuthService } from '@/libs/modules/auth/services/user.auth.service';
import { UAPayload } from '@/libs/modules/refresh-tokens/types/refresh-token-payload.type';
import { TwoFactorService } from './two-factor.service';
import { Verify2faDto } from './dtos/verify-2fa.dto';
import { ValidateRecoveryCodeDto } from './dtos/validate-recovery-code.dto';

@ApiTags('Two-Factor Authentication')
@Controller('auth/2fa')
@ApiBearerAuth()
export class TwoFactorController {
  constructor(
    private readonly twoFactorService: TwoFactorService,
    private readonly userAuthService: UserAuthService,
  ) {}

  private getUaPayload(req: Request): UAPayload {
    const ua = UAParser(req.headers['user-agent']);
    return {
      ipAddress: req.ip,
      userAgent: ua.ua,
      browser: ua.browser.name,
      os: ua.os.name,
    };
  }

  @Post('generate')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Generate TOTP secret and QR code' })
  async generate(@GetUser() user: RequestUser) {
    return this.twoFactorService.generateSecret(user.id);
  }

  @Post('enable')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify TOTP token and enable 2FA' })
  async enable(
    @GetUser() user: RequestUser,
    @Body() dto: Verify2faDto,
  ) {
    return this.twoFactorService.verifyAndEnable(user.id, dto.token);
  }

  @Post('validate')
  @UseGuards(Jwt2faPendingGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate TOTP during login' })
  async validate(
    @GetUser() user: TwoFactorPendingUser,
    @Body() dto: Verify2faDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.twoFactorService.validateToken(user.id, dto.token);
    return this.userAuthService.authenticateUserById(
      user.id,
      this.getUaPayload(req),
      res,
    );
  }

  @Post('validate-recovery')
  @UseGuards(Jwt2faPendingGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Use recovery code during login' })
  async validateRecovery(
    @GetUser() user: TwoFactorPendingUser,
    @Body() dto: ValidateRecoveryCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.twoFactorService.validateRecoveryCode(user.id, dto.code);
    return this.userAuthService.authenticateUserById(
      user.id,
      this.getUaPayload(req),
      res,
    );
  }

  @Post('disable')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Disable 2FA (requires current TOTP code)' })
  async disable(
    @GetUser() user: RequestUser,
    @Body() dto: Verify2faDto,
  ) {
    await this.twoFactorService.disable(user.id, dto.token);
    return { message: 'Two-factor authentication has been disabled' };
  }

  @Post('regenerate-recovery')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Regenerate recovery codes (requires TOTP code)' })
  async regenerateRecovery(
    @GetUser() user: RequestUser,
    @Body() dto: Verify2faDto,
  ) {
    return this.twoFactorService.regenerateRecoveryCodes(user.id, dto.token);
  }
}
