import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum PhoneNumberType {
  LOCAL = 'local',
  TOLL_FREE = 'toll_free',
  MOBILE = 'mobile',
  NATIONAL = 'national',
  SHARED_COST = 'shared_cost',
}

export class SearchAvailableNumbersDto {
  @ApiProperty({ description: 'Country code (e.g. US, GB, DE)' })
  @IsNotEmpty()
  @IsString()
  countryCode: string;

  @ApiPropertyOptional({ enum: PhoneNumberType })
  @IsOptional()
  @IsEnum(PhoneNumberType)
  phoneNumberType?: PhoneNumberType;

  @ApiPropertyOptional({ description: 'City/locality filter' })
  @IsOptional()
  @IsString()
  locality?: string;

  @ApiPropertyOptional({ description: 'State/province filter' })
  @IsOptional()
  @IsString()
  administrativeArea?: string;

  @ApiPropertyOptional({ description: 'Pattern the number should contain' })
  @IsOptional()
  @IsString()
  contains?: string;

  @ApiPropertyOptional({ description: 'Pattern the number should start with' })
  @IsOptional()
  @IsString()
  startsWith?: string;

  @ApiPropertyOptional({ description: 'Pattern the number should end with' })
  @IsOptional()
  @IsString()
  endsWith?: string;

  @ApiPropertyOptional({ default: 10, description: 'Number of results to return' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number;
}
