import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, PipelineStage } from 'mongoose';
import { CallHistory } from '@/libs/schemas/call-history.schema';
import { Message } from '@/libs/schemas/message.schema';
import { User } from '@/libs/schemas/user.schema';
import { CallDirection } from '@/libs/common/enums/call-direction.enum';
import { CallStatus } from '@/libs/common/enums/call-status.enum';
import { MessageDirection } from '@/libs/common/enums/message-direction.enum';
import { MessageStatus } from '@/libs/common/enums/message-status.enum';
import { AnalyticsFiltersDto, AnalyticsGranularity } from './dtos/analytics-filters.dto';

interface DateFilter {
  $gte?: Date;
  $lte?: Date;
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(CallHistory.name)
    private readonly callHistoryModel: Model<CallHistory>,
    @InjectModel(Message.name)
    private readonly messageModel: Model<Message>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) {}

  private buildDateFilter(filters: AnalyticsFiltersDto): DateFilter | null {
    if (!filters.startDate && !filters.endDate) return null;
    const dateFilter: DateFilter = {};
    if (filters.startDate) dateFilter.$gte = new Date(filters.startDate);
    if (filters.endDate) dateFilter.$lte = new Date(filters.endDate);
    return dateFilter;
  }

  private buildCallMatch(
    adminId: Types.ObjectId,
    filters: AnalyticsFiltersDto,
  ): Record<string, any> {
    const match: Record<string, any> = { adminId };
    if (filters.phoneNumberId) {
      match.phoneNumberId = new Types.ObjectId(filters.phoneNumberId);
    }
    if (filters.userId) {
      match.userId = new Types.ObjectId(filters.userId);
    }
    const dateFilter = this.buildDateFilter(filters);
    if (dateFilter) match.startTime = dateFilter;
    return match;
  }

  private buildMessageMatch(
    adminId: Types.ObjectId,
    filters: AnalyticsFiltersDto,
  ): Record<string, any> {
    const match: Record<string, any> = { adminId };
    if (filters.phoneNumberId) {
      match.phoneNumberId = new Types.ObjectId(filters.phoneNumberId);
    }
    if (filters.userId) {
      match.userId = new Types.ObjectId(filters.userId);
    }
    const dateFilter = this.buildDateFilter(filters);
    if (dateFilter) match.createdAt = dateFilter;
    return match;
  }

  private getGranularityDateGroup(
    granularity: AnalyticsGranularity = AnalyticsGranularity.DAY,
    dateField: string,
  ): Record<string, any> {
    switch (granularity) {
      case AnalyticsGranularity.HOUR:
        return {
          year: { $year: dateField },
          month: { $month: dateField },
          day: { $dayOfMonth: dateField },
          hour: { $hour: dateField },
        };
      case AnalyticsGranularity.WEEK:
        return {
          year: { $isoWeekYear: dateField },
          week: { $isoWeek: dateField },
        };
      case AnalyticsGranularity.MONTH:
        return {
          year: { $year: dateField },
          month: { $month: dateField },
        };
      case AnalyticsGranularity.DAY:
      default:
        return {
          year: { $year: dateField },
          month: { $month: dateField },
          day: { $dayOfMonth: dateField },
        };
    }
  }

  async getCallAnalytics(adminId: Types.ObjectId, filters: AnalyticsFiltersDto) {
    const match = this.buildCallMatch(adminId, filters);

    const [kpis, byDirection, byStatus, overTime, peakHours] =
      await Promise.all([
        this.getCallKPIs(match),
        this.getCallsByDirection(match),
        this.getCallsByStatus(match),
        this.getCallsOverTime(match, filters.granularity),
        this.getCallPeakHours(match),
      ]);

    return { ...kpis, byDirection, byStatus, overTime, peakHours };
  }

  private async getCallKPIs(match: Record<string, any>) {
    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $group: {
          _id: null,
          totalCalls: { $sum: 1 },
          totalDuration: { $sum: '$duration' },
          totalCost: {
            $sum: { $toDouble: { $ifNull: ['$totalCost', '0'] } },
          },
          inboundCalls: {
            $sum: {
              $cond: [
                { $eq: ['$direction', CallDirection.INBOUND] },
                1,
                0,
              ],
            },
          },
          outboundCalls: {
            $sum: {
              $cond: [
                { $eq: ['$direction', CallDirection.OUTBOUND] },
                1,
                0,
              ],
            },
          },
          completedCalls: {
            $sum: {
              $cond: [
                { $eq: ['$status', CallStatus.COMPLETED] },
                1,
                0,
              ],
            },
          },
          missedCalls: {
            $sum: {
              $cond: [
                {
                  $in: [
                    '$status',
                    [
                      CallStatus.MISSED,
                      CallStatus.NO_ANSWER,
                      CallStatus.BUSY,
                    ],
                  ],
                },
                1,
                0,
              ],
            },
          },
          answeredCalls: {
            $sum: {
              $cond: [
                {
                  $in: [
                    '$status',
                    [
                      CallStatus.ANSWERED,
                      CallStatus.IN_PROGRESS,
                      CallStatus.COMPLETED,
                    ],
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalCalls: 1,
          totalDuration: 1,
          totalCost: { $round: ['$totalCost', 2] },
          inboundCalls: 1,
          outboundCalls: 1,
          completedCalls: 1,
          missedCalls: 1,
          averageDuration: {
            $cond: [
              { $gt: ['$answeredCalls', 0] },
              { $round: [{ $divide: ['$totalDuration', '$answeredCalls'] }, 0] },
              0,
            ],
          },
          missedRate: {
            $cond: [
              { $gt: ['$totalCalls', 0] },
              {
                $round: [
                  {
                    $multiply: [
                      { $divide: ['$missedCalls', '$totalCalls'] },
                      100,
                    ],
                  },
                  1,
                ],
              },
              0,
            ],
          },
        },
      },
    ];

    const [result] = await this.callHistoryModel.aggregate(pipeline).exec();

    return (
      result || {
        totalCalls: 0,
        totalDuration: 0,
        totalCost: 0,
        inboundCalls: 0,
        outboundCalls: 0,
        completedCalls: 0,
        missedCalls: 0,
        averageDuration: 0,
        missedRate: 0,
      }
    );
  }

  private async getCallsByDirection(match: Record<string, any>) {
    const result = await this.callHistoryModel
      .aggregate([
        { $match: match },
        { $group: { _id: '$direction', count: { $sum: 1 } } },
      ])
      .exec();

    const map: Record<string, number> = {};
    for (const r of result) {
      map[r._id] = r.count;
    }
    return map;
  }

  private async getCallsByStatus(match: Record<string, any>) {
    const result = await this.callHistoryModel
      .aggregate([
        { $match: match },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ])
      .exec();

    const map: Record<string, number> = {};
    for (const r of result) {
      map[r._id] = r.count;
    }
    return map;
  }

  private async getCallsOverTime(
    match: Record<string, any>,
    granularity?: AnalyticsGranularity,
  ) {
    const dateGroup = this.getGranularityDateGroup(
      granularity,
      '$startTime',
    );

    return this.callHistoryModel
      .aggregate([
        { $match: match },
        {
          $group: {
            _id: dateGroup,
            count: { $sum: 1 },
            duration: { $sum: '$duration' },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.hour': 1 } },
      ])
      .exec();
  }

  private async getCallPeakHours(match: Record<string, any>) {
    return this.callHistoryModel
      .aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              dayOfWeek: { $dayOfWeek: '$startTime' },
              hour: { $hour: '$startTime' },
            },
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            day: { $subtract: ['$_id.dayOfWeek', 1] },
            hour: '$_id.hour',
            count: 1,
          },
        },
        { $sort: { day: 1, hour: 1 } },
      ])
      .exec();
  }

  async getMessageAnalytics(
    adminId: Types.ObjectId,
    filters: AnalyticsFiltersDto,
  ) {
    const match = this.buildMessageMatch(adminId, filters);

    const [kpis, overTime] = await Promise.all([
      this.getMessageKPIs(match),
      this.getMessagesOverTime(match, filters.granularity),
    ]);

    return { ...kpis, overTime };
  }

  private async getMessageKPIs(match: Record<string, any>) {
    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $group: {
          _id: null,
          totalMessages: { $sum: 1 },
          inboundMessages: {
            $sum: {
              $cond: [
                { $eq: ['$direction', MessageDirection.INBOUND] },
                1,
                0,
              ],
            },
          },
          outboundMessages: {
            $sum: {
              $cond: [
                { $eq: ['$direction', MessageDirection.OUTBOUND] },
                1,
                0,
              ],
            },
          },
          deliveredMessages: {
            $sum: {
              $cond: [
                { $eq: ['$status', MessageStatus.DELIVERED] },
                1,
                0,
              ],
            },
          },
          failedMessages: {
            $sum: {
              $cond: [{ $eq: ['$status', MessageStatus.FAILED] }, 1, 0],
            },
          },
          totalCost: {
            $sum: { $toDouble: { $ifNull: ['$cost', '0'] } },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalMessages: 1,
          inboundMessages: 1,
          outboundMessages: 1,
          deliveredMessages: 1,
          failedMessages: 1,
          totalCost: { $round: ['$totalCost', 2] },
          deliverySuccessRate: {
            $cond: [
              { $gt: ['$outboundMessages', 0] },
              {
                $round: [
                  {
                    $multiply: [
                      {
                        $divide: [
                          '$deliveredMessages',
                          '$outboundMessages',
                        ],
                      },
                      100,
                    ],
                  },
                  1,
                ],
              },
              0,
            ],
          },
        },
      },
    ];

    const [result] = await this.messageModel.aggregate(pipeline).exec();

    return (
      result || {
        totalMessages: 0,
        inboundMessages: 0,
        outboundMessages: 0,
        deliveredMessages: 0,
        failedMessages: 0,
        totalCost: 0,
        deliverySuccessRate: 0,
      }
    );
  }

  private async getMessagesOverTime(
    match: Record<string, any>,
    granularity?: AnalyticsGranularity,
  ) {
    const dateGroup = this.getGranularityDateGroup(
      granularity,
      '$createdAt',
    );

    return this.messageModel
      .aggregate([
        { $match: match },
        {
          $group: {
            _id: dateGroup,
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.hour': 1 } },
      ])
      .exec();
  }

  async getUserPerformance(
    adminId: Types.ObjectId,
    filters: AnalyticsFiltersDto,
  ) {
    const users = await this.userModel
      .find({ parentAdmin: adminId })
      .select('_id firstName lastName email')
      .lean()
      .exec();

    // Include admin themselves
    const admin = await this.userModel
      .findById(adminId)
      .select('_id firstName lastName email')
      .lean()
      .exec();

    const allUsers = admin ? [admin, ...users] : users;
    if (allUsers.length === 0) return [];

    const userIds = allUsers.map((u) => u._id);

    const callMatch: Record<string, any> = { adminId, userId: { $in: userIds } };
    const msgMatch: Record<string, any> = { adminId, userId: { $in: userIds } };

    const callDateFilter = this.buildDateFilter(filters);
    if (callDateFilter) callMatch.startTime = callDateFilter;

    const msgDateFilter = this.buildDateFilter(filters);
    if (msgDateFilter) msgMatch.createdAt = msgDateFilter;

    const [callStats, msgStats] = await Promise.all([
      this.callHistoryModel
        .aggregate([
          { $match: callMatch },
          {
            $group: {
              _id: '$userId',
              totalCalls: { $sum: 1 },
              totalDuration: { $sum: '$duration' },
              inboundCalls: {
                $sum: {
                  $cond: [
                    { $eq: ['$direction', CallDirection.INBOUND] },
                    1,
                    0,
                  ],
                },
              },
              outboundCalls: {
                $sum: {
                  $cond: [
                    { $eq: ['$direction', CallDirection.OUTBOUND] },
                    1,
                    0,
                  ],
                },
              },
              missedCalls: {
                $sum: {
                  $cond: [
                    {
                      $in: [
                        '$status',
                        [
                          CallStatus.MISSED,
                          CallStatus.NO_ANSWER,
                          CallStatus.BUSY,
                        ],
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ])
        .exec(),
      this.messageModel
        .aggregate([
          { $match: msgMatch },
          {
            $group: {
              _id: '$userId',
              totalMessages: { $sum: 1 },
              inboundMessages: {
                $sum: {
                  $cond: [
                    { $eq: ['$direction', MessageDirection.INBOUND] },
                    1,
                    0,
                  ],
                },
              },
              outboundMessages: {
                $sum: {
                  $cond: [
                    { $eq: ['$direction', MessageDirection.OUTBOUND] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ])
        .exec(),
    ]);

    const callMap = new Map(
      callStats.map((s: any) => [s._id.toString(), s]),
    );
    const msgMap = new Map(
      msgStats.map((s: any) => [s._id.toString(), s]),
    );

    return allUsers.map((user: any) => {
      const id = user._id.toString();
      const calls = (callMap.get(id) as any) || {
        totalCalls: 0,
        totalDuration: 0,
        inboundCalls: 0,
        outboundCalls: 0,
        missedCalls: 0,
      };
      const msgs = (msgMap.get(id) as any) || {
        totalMessages: 0,
        inboundMessages: 0,
        outboundMessages: 0,
      };

      return {
        userId: id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        totalCalls: calls.totalCalls,
        totalDuration: calls.totalDuration,
        averageDuration:
          calls.totalCalls > 0
            ? Math.round(calls.totalDuration / calls.totalCalls)
            : 0,
        inboundCalls: calls.inboundCalls,
        outboundCalls: calls.outboundCalls,
        missedCalls: calls.missedCalls,
        totalMessages: msgs.totalMessages,
        inboundMessages: msgs.inboundMessages,
        outboundMessages: msgs.outboundMessages,
      };
    });
  }

  async exportCallsCsv(adminId: Types.ObjectId, filters: AnalyticsFiltersDto) {
    const match = this.buildCallMatch(adminId, filters);

    const calls = await this.callHistoryModel
      .find(match)
      .sort({ startTime: -1 })
      .lean()
      .exec();

    return calls.map((c: any) => ({
      Date: c.startTime ? new Date(c.startTime).toISOString() : '',
      Direction: c.direction,
      Status: c.status,
      'Contact Number': c.contactedNumber,
      'Contact Name': c.contactedName || '',
      'Duration (s)': c.duration || 0,
      Cost: c.totalCost || '0',
    }));
  }

  async exportMessagesCsv(
    adminId: Types.ObjectId,
    filters: AnalyticsFiltersDto,
  ) {
    const match = this.buildMessageMatch(adminId, filters);

    const messages = await this.messageModel
      .find(match)
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    return messages.map((m: any) => ({
      Date: m.createdAt ? new Date(m.createdAt).toISOString() : '',
      Direction: m.direction,
      Status: m.status,
      From: m.from,
      To: m.to,
      Message: m.text,
      Cost: m.cost || '0',
    }));
  }
}
