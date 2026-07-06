import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsLowercase,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  VALID_PASSWORD_REGEX,
  VALID_USERNAME_REGEX,
} from '@/libs/common/constants/regex';
import { Gender } from '@/libs/common/enums/gender.enum';
// import { CreateUserSettingsDto } from '@/libs/modules/users/dtos/create-user-settings.dto';
import {
  INVALID_PASSWORD_ERROR_MSG,
  INVALID_USERNAME_ERROR_MSG,
} from './error-msgs';

export class RegisterUserDto {
  // @ApiProperty()
  // @IsNotEmpty()
  // @IsString()
  // @IsLowercase()
  // @Matches(VALID_USERNAME_REGEX, {
  //   message: INVALID_USERNAME_ERROR_MSG,
  // })
  // username: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(15)
  firstName: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(15)
  lastName: string;

  @ApiProperty({
    format: 'email',
  })
  @IsNotEmpty()
  @IsEmail()
  @IsLowercase()
  email: string;

  // @ApiPropertyOptional({
  //   enum: Gender,
  // })
  // @IsOptional()
  // @IsEnum(Gender)
  // gender: Gender;

  // @ApiPropertyOptional()
  // @IsOptional()
  // @IsString()
  // profilePic?: string;

  @ApiProperty()
  @IsNotEmpty()
  @MinLength(6)
  @MaxLength(50)
  @Matches(VALID_PASSWORD_REGEX, {
    message: INVALID_PASSWORD_ERROR_MSG,
  })
  password: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  confirmPassword: string;
}
