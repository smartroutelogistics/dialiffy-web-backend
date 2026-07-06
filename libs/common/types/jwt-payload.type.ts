import { UserRole } from '../enums/user-role.enum';

export type JWTPayload = {
  email: string;
  sub: string;
  companyId?: string;
  role: UserRole;
  tokenVersion: number;
  sessionId: string;
  iat: number;
  exp: number;
};
