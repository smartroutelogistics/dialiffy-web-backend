import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class SavePaymentMethodDto {
  @ApiProperty({ example: 'pm_xxx' })
  @IsString()
  @IsNotEmpty()
  stripePaymentMethodId: string;
}
