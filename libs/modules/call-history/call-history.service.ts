import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { plainToClass } from 'class-transformer';
import { CallHistory } from '@/libs/schemas/call-history.schema';
import { CallDirection } from '@/libs/common/enums/call-direction.enum';
import { CallStatus } from '@/libs/common/enums/call-status.enum';
import { ContactsService } from '@/libs/modules/contacts/contacts.service';
import { CallHistorySerializer } from './serializers/call-history.serializer';

export interface CreateCallHistoryDto {
  callSessionId: string;
  userId?: Types.ObjectId | null;
  adminId: Types.ObjectId;
  phoneNumberId: Types.ObjectId;
  contactedNumber: string;
  contactedName?: string;
  direction: CallDirection;
  status: CallStatus;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  hangupCause?: string;
  billedDurationSecs?: number;
  totalCost?: string;
  callQualityStats?: any;
}

export interface UpdateCallHistoryDto {
  status?: CallStatus;
  endTime?: Date;
  duration?: number;
  hangupCause?: string;
  billedDurationSecs?: number;
  totalCost?: string;
  callQualityStats?: any;
  contactedName?: string;
}

export interface CallHistoryFilters {
  phoneNumberId?: Types.ObjectId;
  direction?: CallDirection;
  status?: CallStatus;
  search?: string;
  startDate?: Date;
  endDate?: Date;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
}

@Injectable()
export class CallHistoryService {
  constructor(
    @InjectModel(CallHistory.name)
    private callHistoryModel: Model<CallHistory>,
    private readonly contactsService: ContactsService,
  ) {}

  private serializeCallHistory(callHistory: Partial<CallHistory>) {
    return plainToClass(CallHistorySerializer, callHistory, {
      excludeExtraneousValues: true,
    });
  }

  private async enrichWithContactNames(
    records: CallHistorySerializer[],
    contactMap: Map<string, string>,
  ): Promise<CallHistorySerializer[]> {
    return records.map((record) => {
      const contactName = contactMap.get(record.contactedNumber);
      if (contactName) {
        record.contactedName = contactName;
      }
      return record;
    });
  }

  async create(data: CreateCallHistoryDto): Promise<CallHistory> {
    const callHistory = new this.callHistoryModel(data);
    return callHistory.save();
  }

  async updateByCallSessionId(
    callSessionId: string,
    data: UpdateCallHistoryDto,
  ): Promise<CallHistory | null> {
    return this.callHistoryModel
      .findOneAndUpdate({ callSessionId }, { $set: data }, { new: true })
      .exec();
  }

  async updateByCallSessionIdAndPhoneNumber(
    callSessionId: string,
    phoneNumberId: Types.ObjectId,
    data: UpdateCallHistoryDto,
  ): Promise<CallHistory | null> {
    return this.callHistoryModel
      .findOneAndUpdate(
        { callSessionId, phoneNumberId },
        { $set: data },
        { new: true },
      )
      .exec();
  }

  async findByCallSessionId(
    callSessionId: string,
  ): Promise<CallHistory | null> {
    return this.callHistoryModel.findOne({ callSessionId }).exec();
  }

  async findByCallSessionIdAndPhoneNumber(
    callSessionId: string,
    phoneNumberId: Types.ObjectId,
  ): Promise<CallHistory | null> {
    return this.callHistoryModel
      .findOne({ callSessionId, phoneNumberId })
      .exec();
  }

  async findOrCreate(
    callSessionId: string,
    phoneNumberId: Types.ObjectId,
    createData: CreateCallHistoryDto,
  ): Promise<CallHistory> {
    const callHistory = await this.callHistoryModel
      .findOne({ callSessionId, phoneNumberId })
      .exec();

    if (!callHistory) {
      return await this.create(createData);
    }

    return callHistory;
  }

  async findByPhoneNumber(
    phoneNumberId: Types.ObjectId,
    filters: CallHistoryFilters = {},
    pagination: PaginationOptions = {},
  ): Promise<{ data: CallHistorySerializer[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const query: any = { phoneNumberId };

    if (filters.direction) {
      query.direction = filters.direction;
    }

    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.search) {
      query.$or = [
        { contactedNumber: { $regex: filters.search, $options: 'i' } },
        { contactedName: { $regex: filters.search, $options: 'i' } },
      ];
    }

    if (filters.startDate || filters.endDate) {
      query.startTime = {};
      if (filters.startDate) {
        query.startTime.$gte = filters.startDate;
      }
      if (filters.endDate) {
        query.startTime.$lte = filters.endDate;
      }
    }

    const [rawData, total] = await Promise.all([
      this.callHistoryModel
        .find(query)
        .sort({ startTime: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.callHistoryModel.countDocuments(query).exec(),
    ]);

    const serialized = rawData.map((item) => this.serializeCallHistory(item));

    if (serialized.length > 0) {
      const phoneNumbers = serialized.map((r) => r.contactedNumber);
      const contactMap = await this.contactsService.resolveContactNamesByPhoneNumberId(
        phoneNumberId,
        phoneNumbers,
      );
      await this.enrichWithContactNames(serialized, contactMap);
    }

    return { data: serialized, total, page, limit };
  }

  async findByCallerPhoneNumber(
    phoneNumberId: Types.ObjectId,
    filters: CallHistoryFilters = {},
    pagination: PaginationOptions = {},
  ): Promise<{ data: CallHistorySerializer[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const query: any = { phoneNumberId };

    if (filters.direction) query.direction = filters.direction;
    if (filters.status) query.status = filters.status;
    if (filters.search) {
      query.$or = [
        { contactedNumber: { $regex: filters.search, $options: 'i' } },
        { contactedName: { $regex: filters.search, $options: 'i' } },
      ];
    }
    if (filters.startDate || filters.endDate) {
      query.startTime = {};
      if (filters.startDate) query.startTime.$gte = filters.startDate;
      if (filters.endDate) query.startTime.$lte = filters.endDate;
    }

    const [rawData, total] = await Promise.all([
      this.callHistoryModel
        .find(query)
        .sort({ startTime: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'firstName lastName')
        .populate('phoneNumberId', 'number')
        .lean()
        .exec(),
      this.callHistoryModel.countDocuments(query).exec(),
    ]);

    const serialized = rawData.map((item) => this.serializeCallHistory(item));

    if (serialized.length > 0) {
      const phoneNumbers = serialized.map((r) => r.contactedNumber);
      const contactMap = await this.contactsService.resolveContactNamesByPhoneNumberId(
        phoneNumberId,
        phoneNumbers,
      );
      await this.enrichWithContactNames(serialized, contactMap);
    }

    return { data: serialized, total, page, limit };
  }

  async claimAnswer(
    callHistoryId: string,
    phoneNumberId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<CallHistory> {
    const updated = await this.callHistoryModel
      .findOneAndUpdate(
        { _id: callHistoryId, phoneNumberId, userId: null },
        { $set: { userId } },
        { new: true },
      )
      .lean()
      .exec();

    if (updated) {
      return updated as CallHistory;
    }

    const existing = await this.callHistoryModel
      .findById(callHistoryId)
      .lean()
      .exec();

    if (!existing) {
      throw new NotFoundException('Call not found');
    }
    if (existing.phoneNumberId.toString() !== phoneNumberId.toString()) {
      throw new ForbiddenException('Call does not belong to your phone number');
    }
    throw new ConflictException({
      message: 'Call already claimed',
      userId: existing.userId,
    });
  }

  async findByUser(
    userId: Types.ObjectId,
    filters: CallHistoryFilters = {},
    pagination: PaginationOptions = {},
  ): Promise<{ data: CallHistorySerializer[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const query: any = { userId };

    if (filters.phoneNumberId) {
      query.phoneNumberId = filters.phoneNumberId;
    }

    if (filters.direction) {
      query.direction = filters.direction;
    }

    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.search) {
      query.$or = [
        { contactedNumber: { $regex: filters.search, $options: 'i' } },
        { contactedName: { $regex: filters.search, $options: 'i' } },
      ];
    }

    if (filters.startDate || filters.endDate) {
      query.startTime = {};
      if (filters.startDate) {
        query.startTime.$gte = filters.startDate;
      }
      if (filters.endDate) {
        query.startTime.$lte = filters.endDate;
      }
    }

    const [rawData, total] = await Promise.all([
      this.callHistoryModel
        .find(query)
        .sort({ startTime: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.callHistoryModel.countDocuments(query).exec(),
    ]);

    const serialized = rawData.map((item) => this.serializeCallHistory(item));

    return { data: serialized, total, page, limit };
  }

  async findByAdmin(
    adminId: Types.ObjectId,
    filters: CallHistoryFilters = {},
    pagination: PaginationOptions = {},
  ): Promise<{ data: CallHistorySerializer[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const query: any = { adminId };

    if (filters.phoneNumberId) {
      query.phoneNumberId = filters.phoneNumberId;
    }

    if (filters.direction) {
      query.direction = filters.direction;
    }

    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.search) {
      query.$or = [
        { contactedNumber: { $regex: filters.search, $options: 'i' } },
        { contactedName: { $regex: filters.search, $options: 'i' } },
      ];
    }

    if (filters.startDate || filters.endDate) {
      query.startTime = {};
      if (filters.startDate) {
        query.startTime.$gte = filters.startDate;
      }
      if (filters.endDate) {
        query.startTime.$lte = filters.endDate;
      }
    }

    const [rawData, total] = await Promise.all([
      this.callHistoryModel
        .find(query)
        .sort({ startTime: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'firstName lastName')
        .populate('phoneNumberId', 'number')
        .lean()
        .exec(),
      this.callHistoryModel.countDocuments(query).exec(),
    ]);

    const serialized = rawData.map((item) => this.serializeCallHistory(item));

    if (serialized.length > 0) {
      const phoneNumbers = serialized.map((r) => r.contactedNumber);
      const contactMap = await this.contactsService.resolveContactNames(
        { adminId },
        phoneNumbers,
      );
      await this.enrichWithContactNames(serialized, contactMap);
    }

    return { data: serialized, total, page, limit };
  }

  async delete(callSessionId: string): Promise<void> {
    const result = await this.callHistoryModel.deleteOne({ callSessionId });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Call history not found');
    }
  }
}
