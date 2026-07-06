import { PickType } from '@nestjs/swagger';
import { UserProfileSerializer } from './user-profile.serializer';

export class AdminProfileSerializer extends PickType(UserProfileSerializer, [
  '_id',
  'firstName',
  'lastName',
  'email',
  'role',
  'status',
  'createdAt',
  'updatedAt',
] as const) {}
