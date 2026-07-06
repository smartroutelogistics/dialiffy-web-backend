import { UserRole } from '../enums/user-role.enum';

export type JWTRefreshPayload = {
  sub: string;
  userId: string;
  role: UserRole;
  lineageId: string;
  iat: number;
  exp: number;
};
