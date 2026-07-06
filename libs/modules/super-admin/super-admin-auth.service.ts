import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Response } from 'express';
import { UsersService } from '@/libs/modules/users/users.service';
import { UserAuthService } from '@/libs/modules/auth/services/user.auth.service';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { LoginDto } from '@/libs/modules/auth/dtos/login.dto';
import { UAPayload } from '@/libs/modules/refresh-tokens/types/refresh-token-payload.type';
import { WebLoginResponse } from '@/libs/modules/auth/types/login.response.type';

@Injectable()
export class SuperAdminAuthService {
  constructor(
    private readonly userService: UsersService,
    private readonly userAuthService: UserAuthService,
  ) {}

  async webLogin(
    loginPayload: LoginDto,
    uaPayload: UAPayload,
    response: Response,
  ): Promise<WebLoginResponse> {
    const { email, password } = loginPayload;

    const user = await this.userService.validateUserLoginDetails(email, password);

    if (user.role !== UserRole.SUPER_ADMIN) {
      throw new UnauthorizedException({
        message: 'This login is for super admins only',
      });
    }

    return this.userAuthService.authenticateUserById(
      (user as any)._id.toString(),
      uaPayload,
      response,
    );
  }
}
