import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { VALID_PASSWORD_REGEX } from '@/libs/common/constants/regex';
import { INVALID_PASSWORD_ERROR_MSG } from './error-msgs';

export class SetNewPasswordDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  @Matches(VALID_PASSWORD_REGEX, {
    message: INVALID_PASSWORD_ERROR_MSG,
  })
  password: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  confirmPassword: string;
}
