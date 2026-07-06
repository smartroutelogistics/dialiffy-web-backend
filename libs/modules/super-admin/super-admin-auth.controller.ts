import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { UAParser } from 'ua-parser-js';
import { SkipGlobalThrottler } from '@/libs/common/decorators/throttling/skip-global-throttler.decorator';
import { LoginDto } from '@/libs/modules/auth/dtos/login.dto';
import { WebLoginResponse } from '@/libs/modules/auth/types/login.response.type';
import { UAPayload } from '@/libs/modules/refresh-tokens/types/refresh-token-payload.type';
import { SuperAdminAuthService } from './super-admin-auth.service';

@ApiTags('auth (super-admin)')
@Controller('auth/super-admin')
export class SuperAdminAuthController {
  constructor(private readonly superAdminAuthService: SuperAdminAuthService) {}

  @Post('login')
  @SkipGlobalThrottler()
  async webLogin(
    @Body() loginData: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebLoginResponse> {
    const ua = UAParser(req.headers['user-agent']);
    const uaPayload: UAPayload = {
      ipAddress: req.ip,
      userAgent: ua.ua,
      browser: ua.browser.name,
      os: ua.os.name,
    };
    return this.superAdminAuthService.webLogin(loginData, uaPayload, res);
  }
}
