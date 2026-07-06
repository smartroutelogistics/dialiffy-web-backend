import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';
import { RBACKey } from '../enums/rbac-key.enum';
import throwAuthError, {
  TJwtErrorType,
} from '@/libs/common/utils/throw-auth-error';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }
  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const isPublicApi = this.reflector.getAllAndOverride<boolean>(
      RBACKey.IS_PUBLIC_API,
      [context.getHandler(), context.getClass()],
    );
    if (isPublicApi) {
      return true;
    }
    return super.canActivate(context);
  }

  /**
   *
   * @param err - mostly null
   * @param user - null but check for any edge case
   * @param info - its value is defined by the strategy
   * @param context -request
   * @param status - undefined
   * @returns user object if has, but it is called only when token verification fails out
   */
  handleRequest<TUser = any>(
    err: any,
    user: any,
    info: { message: TJwtErrorType },
    context: ExecutionContext,
    status?: any,
  ): TUser {
    if (err || !user) {
      // Handle case where info is undefined (e.g., when validation throws an exception)
      const errorMessage = info?.message || 'No auth token';
      throwAuthError(errorMessage, 'ACCESS');
    }
    //eslint-disable-next-line
    return user;
  }
}
