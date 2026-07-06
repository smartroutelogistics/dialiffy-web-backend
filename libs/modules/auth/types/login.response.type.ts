import { Gender } from '@/libs/common/enums/gender.enum';
import { UserStatus } from '@/libs/common/enums/user-status.enum';
import { User } from '@/libs/schemas/user.schema';
import { UserProfileSerializer } from '../serializers/user-profile.serializer';
import { AdminProfileSerializer } from '../serializers/admin-profile.serializer';

export type WebLoginResponse = {
  user: UserProfileSerializer | AdminProfileSerializer;
  token: string;
  tokenExpiresIn: number;
};

export type MobileRefreshResponse = {
  refreshToken: string;
  accessToken: string;
};

export type WebRefreshResponse = WebLoginResponse;
// export type WebRefreshResponse = {
//   token: string;
//   expiresIn: number;
// };

export type MobileLoginResponse = WebLoginResponse & MobileRefreshResponse;

export type TwoFactorRequiredResponse = {
  requiresTwoFactor: true;
  tempToken: string;
};
