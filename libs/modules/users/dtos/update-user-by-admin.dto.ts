import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  ValidateNested,
  IsBoolean,
  IsMongoId,
} from 'class-validator';
import { Gender } from '@/libs/common/enums/gender.enum';
import { CreateUserSettingsDto } from './create-user-settings.dto';
import { UpdateUserDtoByUser } from './update-user-by-user.dto';
import { Types } from 'mongoose';

export class UpdateUserDtoByAdmin extends UpdateUserDtoByUser {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isEmailVerified?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isSubscribed?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  checkoutSessionId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  @Transform(({ value }) => new Types.ObjectId(value))
  company?: Types.ObjectId;
}
