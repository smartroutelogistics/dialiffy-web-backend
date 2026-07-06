import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AuthChannel,
  LoginHistoryEvent,
} from '@/libs/common/enums/login-history-event.enum';
import {
  LoginHistory,
  LoginHistoryDocument,
} from '@/libs/schemas/login-history.schema';

export interface LogLoginEventInput {
  userId: Types.ObjectId | string;
  actorUserId?: Types.ObjectId | string;
  refreshTokenId?: Types.ObjectId | string;
  lineageId?: Types.ObjectId | string;
  eventType: LoginHistoryEvent;
  ipAddress: string;
  userAgent: string;
  browser?: string;
  os?: string;
  channel: AuthChannel;
  success: boolean;
  failureReason?: string;
}

@Injectable()
export class LoginHistoryService {
  constructor(
    @InjectModel(LoginHistory.name)
    private readonly model: Model<LoginHistory>,
  ) {}

  async log(input: LogLoginEventInput): Promise<void> {
    await this.model.create({
      userId: new Types.ObjectId(input.userId.toString()),
      actorUserId: input.actorUserId
        ? new Types.ObjectId(input.actorUserId.toString())
        : undefined,
      refreshTokenId: input.refreshTokenId
        ? new Types.ObjectId(input.refreshTokenId.toString())
        : undefined,
      lineageId: input.lineageId
        ? new Types.ObjectId(input.lineageId.toString())
        : undefined,
      eventType: input.eventType,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      browser: input.browser,
      os: input.os,
      channel: input.channel,
      success: input.success,
      failureReason: input.failureReason,
    });
  }

  async listForUser(
    userId: string,
    options: { limit: number; before?: string },
  ): Promise<LoginHistoryDocument[]> {
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
    };
    if (options.before) {
      filter._id = { $lt: new Types.ObjectId(options.before) };
    }
    return this.model
      .find(filter)
      .sort({ _id: -1 })
      .limit(options.limit)
      .lean<LoginHistoryDocument[]>()
      .exec();
  }
}
