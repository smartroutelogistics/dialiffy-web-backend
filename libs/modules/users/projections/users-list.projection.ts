import { UserModelProjection } from '@/libs/schemas/user.schema';

export const USERS_LIST_PROJECTION: UserModelProjection = {
  firstName: true,
  lastName: true,
  email: true,
  createdAt: true,
  updatedAt: true,
  // isEmailVerified: true,
  status: true,
  phoneNumber: true
};
