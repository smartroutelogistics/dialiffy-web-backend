import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { KeywordPaginateAndSortQueryDto } from '@/libs/common/dtos/query.dto';
import { Gender } from '@/libs/common/enums/gender.enum';
import { User } from '@/libs/schemas/user.schema';

export class GetUsersQueryDto extends KeywordPaginateAndSortQueryDto<User> {
  @ApiPropertyOptional({
    enum: Gender,
  })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;
}
