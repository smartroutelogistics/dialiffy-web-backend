import { IsNotEmpty, IsString, IsOptional, IsArray, IsUrl, IsMongoId, Matches, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendMessageDto {
  @ApiProperty({ example: '+15559876543' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{1,14}$/, {
    message: 'to must be a valid E.164 phone number (e.g. +15559876543)',
  })
  to: string;

  @ApiProperty({ example: 'Hello there!' })
  @IsString()
  @MaxLength(1400)
  text: string;

  @ApiPropertyOptional({ example: ['https://example.com/image.jpg'] })
  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true })
  mediaUrls?: string[];

  @ApiPropertyOptional({ description: 'For admins: send from this owned phone number' })
  @IsOptional()
  @IsMongoId()
  fromPhoneNumberId?: string;
}
