import {
  ExecutionContext,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import throwAuthError, {
  TJwtErrorType,
} from '@/libs/common/utils/throw-auth-error';

@Injectable()
export class JwtEmailGuard extends AuthGuard('jwt-email') {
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
    if (err instanceof UnprocessableEntityException) {
      throw err;
    }
    if (info?.message) {
      throwAuthError(info.message, 'EMAIL_VERIFICATION');
    }
    // if (err || !user) {
    //   throwAuthError(info.message);
    // }
    //eslint-disable-next-line
    return user;
  }
}
