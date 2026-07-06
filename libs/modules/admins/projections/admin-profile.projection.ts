import { AdminModelProjection } from '@/libs/schemas/admin.schema';

export const ADMIN_PROFILE_PROJECTION: AdminModelProjection = {
  _id: true,
  firstName: true,
  lastName: true,
  email: true,
  status: true,
  profilePic: true,
  createdAt: true,
  updatedAt: true,
};
