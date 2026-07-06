import {
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';

export type TJwtErrorType =
  | 'jwt expired'
  | 'No auth token'
  | 'invalid signature';

type TokenType = 'ACCESS' | 'REFRESH' | 'EMAIL_VERIFICATION';

export default function throwAuthError(
  message: TJwtErrorType,
  tokenType: TokenType,
) {
  if (message === 'jwt expired') {
    throw new UnauthorizedException({
      tokenType,
      type: `TOKEN_EXPIRED`,
      message: 'your token has been expired',
    });
  } else if (message === 'No auth token') {
    throw new UnauthorizedException({
      tokenType,
      type: `NO_AUTH_TOKEN`,
      message: 'No token provided',
    });
  } else if (message === 'invalid signature') {
    throw new UnauthorizedException({
      tokenType,
      type: `INVALID_TOKEN`,
      message: 'your token is invalid or tempered',
    });
  } else {
    throw new InternalServerErrorException({
      tokenType,
      type: `UNKNOWN_ERROR`,
      message: 'something went wrong while verifying token',
    });
  }
}
