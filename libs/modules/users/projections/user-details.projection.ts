import { UserModelProjection } from '@/libs/schemas/user.schema';

export const USER_DETAILS_PROJECTION: UserModelProjection = {
  firstName: true,
  lastName: true,
  _id: true,
  email: true,
  role: true,
  isEmailVerified: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};
