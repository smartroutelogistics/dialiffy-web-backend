import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, IsNotEmpty } from 'class-validator';

export class AssignPhoneNumberDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsMongoId()
  userId: string;
}
