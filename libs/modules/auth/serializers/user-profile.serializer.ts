import { Expose, Transform, Type } from 'class-transformer';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { UserStatus } from '@/libs/common/enums/user-status.enum';
import { AuthProvider } from '@/libs/common/enums/auth-provider.enum';
import { PhoneNumberSerializer } from './phone-number.serializer';

export class UserProfileSerializer {
  @Expose()
  //eslint-disable-next-line
  @Transform((value) => value.obj._id.toString())
  _id: string;

  @Expose()
  firstName: string;

  @Expose()
  lastName: string;

  @Expose()
  email: string;

  @Expose()
  companyName?: string;

  @Expose()
  status: UserStatus;

  @Expose()
  role: UserRole;

  @Expose()
  isEmailVerified: boolean;

  @Expose()
  authProvider?: AuthProvider;

  @Expose()
  profilePicture?: string;

  @Expose()
  isTwoFactorEnabled?: boolean;

  @Expose()
  @Type(() => PhoneNumberSerializer)
  phoneNumber?: PhoneNumberSerializer;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;
}
