import { ApiProperty } from '@nestjs/swagger';

export class SessionListItem {
  @ApiProperty()
  sessionId: string;

  @ApiProperty({ required: false })
  browser?: string;

  @ApiProperty({ required: false })
  os?: string;

  @ApiProperty({ required: false })
  userAgent?: string;

  @ApiProperty({ required: false })
  ipAddress?: string;

  @ApiProperty({ type: Date })
  createdAt: Date;

  @ApiProperty({ type: Date })
  lastActivityAt: Date;

  @ApiProperty()
  isCurrent: boolean;
}
