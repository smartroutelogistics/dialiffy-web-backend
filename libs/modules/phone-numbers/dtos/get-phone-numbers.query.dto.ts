import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { KeywordPaginateAndSortQueryDto } from '@/libs/common/dtos/query.dto';
import { PhoneNumber } from '@/libs/schemas/phone-number.schema';
import { PhoneNumberStatus } from '@/libs/common/enums/phone-number-status.enum';

export class GetPhoneNumbersQueryDto extends KeywordPaginateAndSortQueryDto<PhoneNumber> {
  @ApiPropertyOptional({ enum: PhoneNumberStatus })
  @IsOptional()
  @IsEnum(PhoneNumberStatus)
  status?: PhoneNumberStatus;
}
