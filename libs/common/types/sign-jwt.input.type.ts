import { UserRole } from '../enums/user-role.enum';
import { JWTEmailVerificationPayload } from './jwt-email-verification.type';

export type SignJWTInput = {
  sub: string;
  role: UserRole;
  email: string;
  companyId?: string;
  tokenVersion: number;
  sessionId: string;
};

export type SignEmailVerificationJWTInput = {
  sub: string;
  role: UserRole;
  email: string;
  type: JWTEmailVerificationPayload['type'];
};

export type SignRefreshJWTInput = {
  sub: string;
  userId: string;
  role: UserRole;
  lineageId: string;
};
