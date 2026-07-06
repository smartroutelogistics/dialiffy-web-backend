import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreatePlanDto {
  @ApiProperty({ example: 'Enterprise - Acme Corp' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 300 })
  @IsNumber()
  @IsNotEmpty()
  @Min(1)
  price: number;

  @ApiProperty({ example: 10 })
  @IsInt()
  @IsNotEmpty()
  @Min(1)
  maxPhoneNumbers: number;

  @ApiProperty({ example: 50 })
  @IsInt()
  @IsNotEmpty()
  @Min(1)
  maxUsers: number;

  @ApiPropertyOptional({ example: 'admin-object-id' })
  @IsOptional()
  @IsString()
  assignedAdminId?: string;
}
