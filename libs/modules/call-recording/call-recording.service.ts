import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { plainToClass } from 'class-transformer';
import {
  CallRecording,
  RecordingStatus,
} from '@/libs/schemas/call-recording.schema';
import { CloudinaryService } from '@/libs/common/modules/cloudinary/cloudinary.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { CallRecordingSerializer } from './serializers/call-recording.serializer';
import { GetCallRecordingsDto } from './dtos/get-call-recordings.dto';

interface CreateRecordingDto {
  callSessionId: string;
  callHistoryId?: Types.ObjectId;
  userId: Types.ObjectId;
  adminId: Types.ObjectId;
  phoneNumberId: Types.ObjectId;
}

@Injectable()
export class CallRecordingService {
  private readonly LOG_CONTEXT = 'CallRecordingService';

  constructor(
    @InjectModel(CallRecording.name)
    private readonly callRecordingModel: Model<CallRecording>,
    private readonly cloudinaryService: CloudinaryService,
    private readonly logger: LoggerService,
  ) {}

  private serialize(doc: any) {
    return plainToClass(CallRecordingSerializer, doc, {
      excludeExtraneousValues: true,
    });
  }

  async createPending(data: CreateRecordingDto) {
    const recording = await this.callRecordingModel.create({
      ...data,
      status: RecordingStatus.PENDING,
    });
    this.logger.log(
      `Created pending recording ${recording._id} for session ${data.callSessionId}`,
      this.LOG_CONTEXT,
    );
    return recording;
  }

  async markSaved(
    id: Types.ObjectId | string,
    audioUrl: string,
    cloudinaryPublicId: string,
    durationSecs: number,
    fileSizeBytes: number,
  ) {
    const recording = await this.callRecordingModel.findByIdAndUpdate(
      id,
      {
        audioUrl,
        cloudinaryPublicId,
        durationSecs,
        fileSizeBytes,
        status: RecordingStatus.SAVED,
      },
      { new: true },
    );
    if (!recording) {
      throw new NotFoundException('Recording not found');
    }
    this.logger.log(
      `Marked recording ${id} as saved`,
      this.LOG_CONTEXT,
    );
    return recording;
  }

  async markFailed(id: Types.ObjectId | string) {
    await this.callRecordingModel.findByIdAndUpdate(id, {
      status: RecordingStatus.FAILED,
    });
    this.logger.log(
      `Marked recording ${id} as failed`,
      this.LOG_CONTEXT,
    );
  }

  async findById(id: string) {
    const recording = await this.callRecordingModel.findById(id).lean();
    if (!recording) {
      throw new NotFoundException('Recording not found');
    }
    return this.serialize(recording);
  }

  async findByCallSessionId(callSessionId: string) {
    const recording = await this.callRecordingModel
      .findOne({ callSessionId, status: RecordingStatus.SAVED })
      .lean();
    if (!recording) {
      throw new NotFoundException('Recording not found for this call');
    }
    return this.serialize(recording);
  }

  async findByCallSessionIdRaw(callSessionId: string) {
    return this.callRecordingModel
      .findOne({ callSessionId })
      .lean();
  }

  async findAll(
    userId: Types.ObjectId,
    isAdmin: boolean,
    query: GetCallRecordingsDto,
  ) {
    const filter: any = {};

    if (isAdmin) {
      filter.adminId = userId;
    } else {
      filter.userId = userId;
    }

    if (query.phoneNumberId) {
      filter.phoneNumberId = new Types.ObjectId(query.phoneNumberId);
    }

    if (query.status) {
      filter.status = query.status;
    } else {
      filter.status = RecordingStatus.SAVED;
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.callRecordingModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.callRecordingModel.countDocuments(filter),
    ]);

    return {
      data: data.map((d) => this.serialize(d)),
      total,
      page,
      limit,
    };
  }

  async delete(id: string) {
    const recording = await this.callRecordingModel.findById(id).lean();
    if (!recording) {
      throw new NotFoundException('Recording not found');
    }

    if (recording.cloudinaryPublicId) {
      await this.cloudinaryService.deleteImage(recording.cloudinaryPublicId);
    }

    await this.callRecordingModel.findByIdAndDelete(id);
    this.logger.log(`Deleted recording ${id}`, this.LOG_CONTEXT);
    return { deleted: true };
  }
}
