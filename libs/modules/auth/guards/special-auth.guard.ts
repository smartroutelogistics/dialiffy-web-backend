import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class SpecialAuthGuard implements CanActivate {
  constructor(private readonly configService: ConfigService<TAllConfig>) {}
  canActivate(context: ExecutionContext): boolean {
    const request: Request = context.switchToHttp().getRequest();
    const token = request.headers['x-access-token'] as string;

    const refToken = this.configService.get('jwt.specialAuthSecret', {
      infer: true,
    });
    if (!token || token !== refToken) {
      throw new UnauthorizedException(
        'you are not authorized to access this resource',
      );
    }
    return true;
  }
}
