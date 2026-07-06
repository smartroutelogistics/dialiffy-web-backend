import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsBoolean,
  IsArray,
  IsObject,
  IsOptional,
  IsDateString,
  IsNotEmpty,
  IsEmail,
  IsEnum,
  IsNumber,
  ValidateNested,
} from 'class-validator';

// Define the TEmailAddress class
export class TEmailAddress {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty()
  @IsString()
  @IsEmail()
  address: string;
}
class MailReference {
  @ApiProperty()
  @IsString()
  mailbox: string;

  @ApiProperty()
  @IsNumber()
  id: number;
  @ApiProperty()
  @IsEnum(['reply', 'replyAll', 'forward'])
  action: 'reply' | 'replyAll' | 'forward';
}
export class SendMailDto {
  @ApiProperty()
  @IsObject()
  @IsNotEmpty()
  from: TEmailAddress;

  @ApiProperty()
  @IsArray()
  @IsNotEmpty()
  to: TEmailAddress;

  @ApiProperty({ type: [TEmailAddress] })
  @IsArray()
  @IsOptional()
  cc?: TEmailAddress;

  @ApiProperty({ type: [TEmailAddress] })
  @IsArray()
  @IsOptional()
  bcc?: TEmailAddress;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  text?: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  html?: string;

  @ApiProperty({ type: [Object] })
  @IsOptional()
  @IsArray()
  attachments?: object[];

  @ApiProperty()
  @IsOptional()
  @IsDateString()
  sendTime?: string;

  @ApiProperty()
  @IsOptional()
  @ValidateNested()
  @Type(() => MailReference)
  reference?: MailReference;
}
