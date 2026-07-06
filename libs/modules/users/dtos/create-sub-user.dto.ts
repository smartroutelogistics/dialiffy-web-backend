import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsLowercase,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  VALID_PASSWORD_REGEX,
} from '@/libs/common/constants/regex';
import {
  INVALID_PASSWORD_ERROR_MSG,
} from '../../auth/dtos/error-msgs';

export class CreateSubUserDto {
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

  @ApiProperty({ format: 'email' })
  @IsNotEmpty()
  @IsEmail()
  @IsLowercase()
  email: string;

  @ApiProperty()
  @IsNotEmpty()
  @MinLength(6)
  @MaxLength(50)
  @Matches(VALID_PASSWORD_REGEX, {
    message: INVALID_PASSWORD_ERROR_MSG,
  })
  password: string;
}
