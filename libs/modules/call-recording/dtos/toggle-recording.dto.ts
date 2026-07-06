import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class ToggleRecordingDto {
  @ApiProperty()
  @IsBoolean()
  recordingEnabled: boolean;
}
