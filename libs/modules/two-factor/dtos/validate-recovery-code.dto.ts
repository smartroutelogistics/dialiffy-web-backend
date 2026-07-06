import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ValidateRecoveryCodeDto {
  @ApiProperty({ example: 'ABCD1234', description: 'One-time recovery code' })
  @IsString()
  @IsNotEmpty()
  code: string;
}
