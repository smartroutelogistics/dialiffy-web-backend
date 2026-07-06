import { JWTPayload } from './jwt-payload.type';

type VerificationType = 'email-verification' | 'reset-password';

export type JWTEmailVerificationPayload = JWTPayload & {
  type: VerificationType;
};
