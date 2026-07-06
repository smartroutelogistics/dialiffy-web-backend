import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { JWTEmailVerificationPayload } from '@/libs/common/types/jwt-email-verification.type';

export class ResendEmailDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsEnum(['email-verification', 'reset-password'])
  type: JWTEmailVerificationPayload['type'];
}
