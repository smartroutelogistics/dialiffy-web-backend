import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsString } from 'class-validator';

export class CreateManualSubscriptionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  adminId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  planId: string;

  @ApiProperty()
  @IsDateString()
  @IsNotEmpty()
  periodStart: string;

  @ApiProperty()
  @IsDateString()
  @IsNotEmpty()
  periodEnd: string;
}
