import { UserModelProjection } from '@/libs/schemas/user.schema';
import { ADMIN_PROFILE_PROJECTION } from '../../admins/projections/admin-profile.projection';

export const USER_PROFILE_PROJECTION: UserModelProjection = {
  ...ADMIN_PROFILE_PROJECTION,
  role: true,
  isEmailVerified: true,
  companyName: true,
  profilePicture: true, // User schema uses profilePicture, not profilePic
  phoneNumber: true,
  isTwoFactorEnabled: true,
};
