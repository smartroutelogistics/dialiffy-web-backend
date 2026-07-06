import { WildduckPaginateQueryDto } from '@/libs/common/dtos/wildduck.query.dto';
import { SortDirection } from '@/libs/common/enums/sort-direction.enum';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum StatusEnum {
  READ = 'read',
  UNREAD = 'unread',
}
export class MessageQueryDto extends WildduckPaginateQueryDto {
  @ApiPropertyOptional({
    description: 'Cursor enum for Order asc or desc',
    type: String,
    enum: SortDirection,
    enumName: 'SortDirection',
  })
  @IsOptional()
  @IsString()
  order: SortDirection;

  @ApiPropertyOptional({
    description: 'Message read or unread status for sorting',
    type: String,
    enum: StatusEnum,
    enumName: 'StatusEnum',
  })
  @IsOptional()
  @IsEnum(StatusEnum)
  unseen: StatusEnum;
}
