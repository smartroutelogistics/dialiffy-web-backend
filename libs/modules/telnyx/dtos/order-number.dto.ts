import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class OrderNumberDto {
  @ApiProperty({
    description: 'Phone numbers to order in E.164 format (e.g. +14155551234)',
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  phoneNumbers: string[];

  @ApiPropertyOptional({ description: 'Connection ID to associate with the numbers' })
  @IsOptional()
  @IsString()
  connectionId?: string;

  @ApiPropertyOptional({ description: 'Messaging profile ID to associate with the numbers' })
  @IsOptional()
  @IsString()
  messagingProfileId?: string;

  @ApiPropertyOptional({ description: 'Billing group ID' })
  @IsOptional()
  @IsString()
  billingGroupId?: string;

  @ApiPropertyOptional({ description: 'Customer reference for lookup' })
  @IsOptional()
  @IsString()
  customerReference?: string;
}
