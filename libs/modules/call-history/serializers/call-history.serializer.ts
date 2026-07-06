import { Expose, Transform, Type } from 'class-transformer';
import { CallDirection } from '@/libs/common/enums/call-direction.enum';
import { CallStatus } from '@/libs/common/enums/call-status.enum';

export class PopulatedUserSerializer {
  @Expose()
  @Transform((value) => value.obj._id?.toString())
  _id: string;

  @Expose()
  firstName?: string;

  @Expose()
  lastName?: string;
}

export class CallHistorySerializer {
  @Expose()
  @Transform((value) => value.obj._id.toString())
  _id: string;

  @Expose()
  @Transform((value) => {
    const p = value.obj.phoneNumberId;
    if (!p) return null;
    if (typeof p === 'object' && 'number' in p) {
      return { _id: p._id?.toString(), number: p.number };
    }
    return p.toString();
  })
  phoneNumberId?: { _id: string; number: string } | string | null;

  @Expose()
  contactedNumber: string;

  @Expose()
  contactedName?: string;

  @Expose()
  direction: CallDirection;

  @Expose()
  status: CallStatus;

  @Expose()
  duration: number;

  @Expose()
  startTime: Date;

  @Expose()
  endTime?: Date;

  @Expose()
  hangupCause?: string;

  @Expose()
  @Transform((value) => value.obj.recordingId?.toString())
  recordingId?: string;

  @Expose()
  hasRecording?: boolean;

  @Expose()
  @Transform((value) => {
    const u = value.obj.userId;
    if (!u) return null;
    if (typeof u === 'object' && ('firstName' in u || 'lastName' in u)) {
      return {
        _id: u._id?.toString(),
        firstName: u.firstName,
        lastName: u.lastName,
      };
    }
    return u.toString();
  })
  @Type(() => PopulatedUserSerializer)
  userId?: PopulatedUserSerializer | string | null;
}
