import { Types } from 'mongoose';

export type UAPayload = {
  ipAddress?: string;
  userAgent?: string;
  browser?: string;
  os?: string;
};

export type RefreshTokenPayload = UAPayload & {
  user: string | Types.ObjectId;
  expiresAt: Date;
  lineageId: Types.ObjectId;
  parentTokenId?: Types.ObjectId | null;
  absoluteExpiresAt: Date;
};
