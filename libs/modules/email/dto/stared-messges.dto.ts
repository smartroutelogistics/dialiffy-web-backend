import { WildduckPaginateQueryDto } from '@/libs/common/dtos/wildduck.query.dto';
import { SortDirection } from '@/libs/common/enums/sort-direction.enum';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class GetStaredMessageDto extends WildduckPaginateQueryDto {
  @ApiPropertyOptional({
    description: 'Cursor enum for Order asc or desc',
    type: String,
    enum: SortDirection,
    enumName: 'SortDirection',
  })
  @IsOptional()
  @IsString()
  order: SortDirection;
}
