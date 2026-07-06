import { Expose, Transform } from 'class-transformer';
import { RecordingStatus } from '@/libs/schemas/call-recording.schema';

export class CallRecordingSerializer {
  @Expose()
  @Transform((value) => value.obj._id.toString())
  _id: string;

  @Expose()
  callSessionId: string;

  @Expose()
  @Transform((value) => value.obj.callHistoryId?.toString())
  callHistoryId?: string;

  @Expose()
  audioUrl?: string;

  @Expose()
  durationSecs: number;

  @Expose()
  fileSizeBytes: number;

  @Expose()
  format: string;

  @Expose()
  status: RecordingStatus;

  @Expose()
  createdAt: Date;
}
