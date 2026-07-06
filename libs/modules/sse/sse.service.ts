import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Subject, Observable } from 'rxjs';
import { filter, map, takeUntil } from 'rxjs/operators';
import type { MessageEvent } from '@nestjs/common';
import { User } from '@/libs/schemas/user.schema';
import { PhoneNumber } from '@/libs/schemas/phone-number.schema';

@Injectable()
export class SseService implements OnModuleDestroy {
  private readonly events$ = new Subject<{
    userId: string;
    event: string;
    data: any;
  }>();

  private readonly destroy$ = new Subject<void>();

  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    @InjectModel(PhoneNumber.name)
    private readonly phoneNumberModel: Model<PhoneNumber>,
  ) {}

  sendToUser(userId: string, event: string, data: any = {}): void {
    this.events$.next({ userId, event, data });
  }

  async sendToPhoneNumber(
    phoneNumberId: string | Types.ObjectId,
    event: string,
    data: any = {},
  ): Promise<void> {
    const objectId = new Types.ObjectId(phoneNumberId.toString());
    const [assignees, phoneNumber] = await Promise.all([
      this.userModel.find({ phoneNumber: objectId }, '_id').lean().exec(),
      this.phoneNumberModel.findById(objectId, 'adminId').lean().exec(),
    ]);
    const recipientIds = new Set<string>();
    for (const u of assignees) recipientIds.add(u._id.toString());
    if (phoneNumber?.adminId) recipientIds.add(phoneNumber.adminId.toString());
    for (const id of recipientIds) {
      this.sendToUser(id, event, data);
    }
  }

  getUserStream(userId: string): Observable<MessageEvent> {
    return this.events$.pipe(
      takeUntil(this.destroy$),
      filter((e) => e.userId === userId),
      map(
        (e) =>
          ({
            type: e.event,
            data: JSON.stringify({ event: e.event, data: e.data }),
          }) as MessageEvent,
      ),
    );
  }

  onModuleDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
