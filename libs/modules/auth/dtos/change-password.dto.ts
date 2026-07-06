import { ApiProperty } from '@nestjs/swagger';
import { SetNewPasswordDto } from './set-new-password.dto';
import { IsNotEmpty, IsString } from 'class-validator';

export class ChangePasswordDto extends SetNewPasswordDto {
  @ApiProperty({ type: String })
  @IsString()
  @IsNotEmpty()
  oldPassword: string;
}
