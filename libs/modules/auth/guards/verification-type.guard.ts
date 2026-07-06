import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  Type,
} from '@nestjs/common';
import { Request } from 'express';
import { JWTEmailVerificationPayload } from '@/libs/common/types/jwt-email-verification.type';
import { RequestUserForEmailVerification } from '@/libs/common/types/request-user.type';

export function VerificationTypeGuard(
  expectedType: JWTEmailVerificationPayload['type'],
): Type<CanActivate> {
  @Injectable()
  class TypeGuardMixin implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
      const request = context.switchToHttp().getRequest<Request>();

      const user = request.user as RequestUserForEmailVerification;

      if (user?.type !== expectedType) {
        throw new ForbiddenException({
          message: 'You are not allowed to access this route.',
        });
      }
      return true;
    }
  }

  return TypeGuardMixin;
}
