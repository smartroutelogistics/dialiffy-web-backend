import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { UserRole } from '../common/enums/user-role.enum';
import { UserStatus } from '../common/enums/user-status.enum';
import { AuthProvider } from '../common/enums/auth-provider.enum';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

@Schema({ timestamps: true })
export class User {
  @Prop({
    trim: true,
    required: true,
  })
  firstName: string;

  @Prop({
    trim: true,
    required: true,
  })
  lastName: string;

  @Prop({
    required: false,
  })
  companyName?: string;

  @Prop({
    required: false,
  })
  companyPhone?: string;
   
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  })
  parentAdmin?: mongoose.Types.ObjectId;

  @Prop({
    trim: true,
    lowercase: true,
    required: true,
    unique: true,
  })
  email: string;

  @Prop({
    required: false,
  })
  password?: string;

  @Prop({ enum: Object.values(UserRole), default: UserRole.USER })
  role?: UserRole;

  @Prop({ type: Number, default: 0 })
  tokenVersion: number;

  @Prop({
    enum: UserStatus,
    default: UserStatus.ACTIVE,
  })
  status?: UserStatus;

  @Prop({ default: false })
  isEmailVerified?: boolean;

  @Prop({
    enum: AuthProvider,
    default: AuthProvider.LOCAL,
  })
  authProvider?: AuthProvider;

  @Prop({
    trim: true,
  })
  providerId?: string;

  @Prop({
    trim: true,
  })
  profilePicture?: string;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PhoneNumber',
    required: false,
  })
  phoneNumber?: mongoose.Types.ObjectId;

  @Prop({ default: false })
  isTwoFactorEnabled?: boolean;

  @Prop({ required: false, select: false })
  twoFactorSecret?: string;

  @Prop({ type: [String], default: [], select: false })
  twoFactorRecoveryCodes?: string[];
}

export const UserSchema = SchemaFactory.createForClass(User);

export type UserWithTimestamps = User & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type UserModelFields = keyof UserWithTimestamps;

export type UserModelProjection = ProjectionFieldsOf<UserWithTimestamps>;
