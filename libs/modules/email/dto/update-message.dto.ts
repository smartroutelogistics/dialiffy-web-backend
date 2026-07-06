// DTO (UpdateMessageDto)
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsBoolean,
  IsOptional,
  IsObject,
  IsDateString,
} from 'class-validator';

export class UpdateMessageDto {
  @ApiPropertyOptional({
    description: 'ID of the target Mailbox if you want to move messages',
    example: '507f1f77bcf86cd799439012',
  })
  @IsOptional()
  @IsString()
  moveTo?: string;

  @ApiPropertyOptional({
    description: 'State of the \\Seen flag (read/unread)',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  seen?: boolean;

  @ApiPropertyOptional({
    description: 'State of the \\Deleted flag',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  deleted?: boolean;

  @ApiPropertyOptional({
    description: 'State of the \\Flagged flag (starred/important)',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  flagged?: boolean;

  @ApiPropertyOptional({
    description: 'State of the \\Draft flag',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  draft?: boolean;

  @ApiPropertyOptional({
    description: 'Expiration date for the message',
    example: '2024-07-29T15:51:28.071Z',
  })
  @IsOptional()
  @IsDateString()
  expires?: string;

  @ApiPropertyOptional({
    description:
      'Optional metadata, must be an object or JSON formatted string',
    example: { key: 'value' },
  })
  @IsOptional()
  @IsObject()
  metaData?: any;

  @ApiPropertyOptional({
    description: 'Session identifier for the logs',
    example: 'session-123',
  })
  @IsOptional()
  @IsString()
  sess?: string;

  @ApiPropertyOptional({
    description: 'IP address for the logs',
    example: '192.168.1.1',
  })
  @IsOptional()
  @IsString()
  ip?: string;
}
