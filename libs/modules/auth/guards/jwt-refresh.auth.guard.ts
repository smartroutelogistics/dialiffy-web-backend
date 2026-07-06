import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import throwAuthError, {
  TJwtErrorType,
} from '@/libs/common/utils/throw-auth-error';

@Injectable()
export class JwtRefreshAuthGuard extends AuthGuard('jwt-refresh') {
  constructor() {
    super();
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
      throwAuthError(info.message, 'REFRESH');
    }
    //eslint-disable-next-line
    return user;
  }
}
