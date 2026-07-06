import { UserRole } from '../enums/user-role.enum';
import { JWTEmailVerificationPayload } from './jwt-email-verification.type';

export type RequestUser = {
  id: string;
  email: string;
  role: UserRole;
  companyId?: string;
  sessionId: string;
};

export type RequestUserForEmailVerification = JWTEmailVerificationPayload & {
  isEmailVerified: boolean;
};
