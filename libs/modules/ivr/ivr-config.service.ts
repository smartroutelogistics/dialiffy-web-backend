import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IvrConfig } from '@/libs/schemas/ivr-config.schema';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@Injectable()
export class IvrConfigService {
  private readonly LOG_CONTEXT = 'IvrConfigService';

  constructor(
    @InjectModel(IvrConfig.name)
    private readonly ivrConfigModel: Model<IvrConfig>,
    private readonly logger: LoggerService,
  ) {}

  async create(data: {
    phoneNumberId: Types.ObjectId;
    adminId: Types.ObjectId;
    greetingText: string;
    greetingVoice?: string;
    greetingLanguage?: string;
    invalidInputText?: string;
    timeoutText?: string;
    timeoutSeconds?: number;
    maxRetries?: number;
    fallbackAction?: string;
    fallbackTransferTo?: string;
    options?: Array<{
      digit: string;
      label: string;
      action: string;
      transferTo?: string;
      speakText?: string;
    }>;
    enabled?: boolean;
  }): Promise<IvrConfig> {
    const existing = await this.ivrConfigModel
      .findOne({ phoneNumberId: data.phoneNumberId })
      .lean()
      .exec();

    if (existing) {
      throw new ConflictException('IVR config already exists for this phone number');
    }

    const config = await this.ivrConfigModel.create(data);

    this.logger.log(
      `Created IVR config for phone ${data.phoneNumberId}`,
      this.LOG_CONTEXT,
    );

    return config;
  }

  async findByPhoneNumberId(phoneNumberId: Types.ObjectId): Promise<IvrConfig | null> {
    return this.ivrConfigModel
      .findOne({ phoneNumberId })
      .lean()
      .exec();
  }

  async findById(id: Types.ObjectId): Promise<IvrConfig | null> {
    return this.ivrConfigModel.findById(id).lean().exec();
  }

  async findByAdmin(adminId: Types.ObjectId): Promise<IvrConfig[]> {
    return this.ivrConfigModel
      .find({ adminId })
      .lean()
      .exec();
  }

  async update(
    phoneNumberId: Types.ObjectId,
    data: Partial<{
      greetingText: string;
      greetingVoice: string;
      greetingLanguage: string;
      invalidInputText: string;
      timeoutText: string;
      timeoutSeconds: number;
      maxRetries: number;
      fallbackAction: string;
      fallbackTransferTo: string;
      options: Array<{
        digit: string;
        label: string;
        action: string;
        transferTo?: string;
        speakText?: string;
      }>;
      enabled: boolean;
    }>,
  ): Promise<IvrConfig> {
    const config = await this.ivrConfigModel
      .findOneAndUpdate({ phoneNumberId }, { $set: data }, { new: true })
      .lean()
      .exec();

    if (!config) {
      throw new NotFoundException('IVR config not found for this phone number');
    }

    this.logger.log(
      `Updated IVR config for phone ${phoneNumberId}`,
      this.LOG_CONTEXT,
    );

    return config;
  }

  async delete(phoneNumberId: Types.ObjectId): Promise<void> {
    const result = await this.ivrConfigModel
      .deleteOne({ phoneNumberId })
      .exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException('IVR config not found for this phone number');
    }

    this.logger.log(
      `Deleted IVR config for phone ${phoneNumberId}`,
      this.LOG_CONTEXT,
    );
  }

  async toggleEnabled(phoneNumberId: Types.ObjectId, enabled: boolean): Promise<IvrConfig> {
    const config = await this.ivrConfigModel
      .findOneAndUpdate(
        { phoneNumberId },
        { $set: { enabled } },
        { new: true },
      )
      .lean()
      .exec();

    if (!config) {
      throw new NotFoundException('IVR config not found for this phone number');
    }

    this.logger.log(
      `${enabled ? 'Enabled' : 'Disabled'} IVR for phone ${phoneNumberId}`,
      this.LOG_CONTEXT,
    );

    return config;
  }
}
