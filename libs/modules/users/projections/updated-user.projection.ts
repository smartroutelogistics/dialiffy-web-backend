import { UserModelProjection } from '@/libs/schemas/user.schema';

export const UPDATED_USER_PROJECTION: UserModelProjection = {
  firstName: true,
  lastName: true,
  _id: true,
  email: true,
  role: true,
  status: true,
  isEmailVerified: true,
};
