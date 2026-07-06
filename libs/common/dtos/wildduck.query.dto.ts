import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginateQueryDto } from './query.dto';
import { IsOptional, IsString } from 'class-validator';

export class WildduckPaginateQueryDto extends PaginateQueryDto {
  @ApiPropertyOptional({
    description: 'Cursor value for next page',
    type: String,
  })
  @IsOptional()
  @IsString()
  next?: string | boolean;

  @ApiPropertyOptional({
    description: 'Cursor value for previous page',
    type: String,
  })
  @IsOptional()
  @IsString()
  previous?: string | boolean;
}
