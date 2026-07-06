import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, RootFilterQuery, Types } from 'mongoose';
import * as crypto from 'crypto';
import {
  DEFAULT_QUERY_LIMIT,
  DEFAULT_QUERY_PAGE,
} from '@/libs/common/dtos/query.dto';
import { SortDirection } from '@/libs/common/enums/sort-direction.enum';
import { PhoneNumberStatus } from '@/libs/common/enums/phone-number-status.enum';
import { getKeywordFilter } from '@/libs/common/utils/get-keyword-filter';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import {
  PhoneNumber,
  PhoneNumberModelFields,
  PhoneNumberWithTimestamps,
} from '@/libs/schemas/phone-number.schema';
import { SipCredentials } from '@/libs/schemas/sip-credentials.schema';
import { User } from '@/libs/schemas/user.schema';
import { Subscription } from '@/libs/schemas/subscription.schema';
import { Plan } from '@/libs/schemas/plan.schema';
import { SubscriptionStatus } from '@/libs/common/enums/subscription-status.enum';
import { encryptAES } from '@/libs/common/helpers/crypto/aes.helper';
import { CreatePhoneNumberDto } from './dtos/create-phone-number.dto';
import { GetPhoneNumbersQueryDto } from './dtos/get-phone-numbers.query.dto';
import { PHONE_NUMBERS_LIST_PROJECTION } from './projections/phone-numbers-list.projection';
import { TelnyxService } from '../telnyx/telnyx.service';
import { SearchAvailableNumbersDto } from '../telnyx/dtos/search-numbers.dto';
import { OrderNumberDto } from '../telnyx/dtos/order-number.dto';
import { UsersService } from '../users/users.service';

@Injectable()
export class PhoneNumbersService {
  private defaultQueryPage = DEFAULT_QUERY_PAGE;
  private defaultQueryLimit = DEFAULT_QUERY_LIMIT;
  private keywordFilterFields: PhoneNumberModelFields[] = ['number', 'country'];
  private defaultSortField: PhoneNumberModelFields = 'createdAt';
  private defaultSortDirection = SortDirection.DESCENDING;

  constructor(
    @InjectModel(PhoneNumber.name)
    private phoneNumberModel: Model<PhoneNumber>,
    @InjectModel(SipCredentials.name)
    private sipCredentialsModel: Model<SipCredentials>,
    @InjectModel(User.name)
    private userModel: Model<User>,
    @InjectModel(Subscription.name)
    private subscriptionModel: Model<Subscription>,
    @InjectModel(Plan.name)
    private planModel: Model<Plan>,
    private readonly telnyxService: TelnyxService,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {}

  async create(adminId: string, data: CreatePhoneNumberDto) {
    const existing = await this.phoneNumberModel.findOne({
      number: data.number,
    });
    if (existing) {
      throw new BadRequestException({
        message: 'Phone number already exists',
      });
    }

    const phoneNumber = new this.phoneNumberModel({
      ...data,
      adminId: new Types.ObjectId(adminId),
      status: PhoneNumberStatus.AVAILABLE,
    });

    return phoneNumber.save();
  }

  async get(adminId: string, query: GetPhoneNumbersQueryDto) {
    const {
      keyword,
      status,
      page = this.defaultQueryPage,
      limit = this.defaultQueryLimit,
      sortBy = this.defaultSortField,
      sortDirection = this.defaultSortDirection,
    } = query;

    const skip = (page - 1) * limit;
    let filter: RootFilterQuery<PhoneNumber> = {
      adminId: new Types.ObjectId(adminId),
    };

    if (status) {
      filter.status = status;
    }

    const keywordFilter = getKeywordFilter<PhoneNumberWithTimestamps>(
      keyword,
      this.keywordFilterFields,
    );

    filter = { ...filter, ...keywordFilter };

    return this.phoneNumberModel
      .find(filter, PHONE_NUMBERS_LIST_PROJECTION, { skip, limit })
      .sort({ [sortBy]: sortDirection });
  }

  async searchTelnyxNumbers(dto: SearchAvailableNumbersDto) {
    const results = await this.telnyxService.searchAvailableNumbers(dto);

    return results.map((num) => ({
      phoneNumber: num.phone_number,
      phoneNumberType: num.phone_number_type,
      country: num.region_information.find((r) => r.region_type === 'country_code')?.region_name || null,
      state: num.region_information.find((r) => r.region_type === 'state')?.region_name || null,
      monthlyCost: num.cost_information.monthly_cost,
      upfrontCost: num.cost_information.upfront_cost,
      currency: num.cost_information.currency,
    }));
  }

  private generateSipUsername(phoneNumber: string): string {
    const digits = phoneNumber.replace(/\D/g, '').slice(-10);
    const rand = crypto.randomBytes(3).toString('hex');
    return `d${digits}${rand}`;
  }

  private generateSipPassword(): string {
    return crypto.randomBytes(16).toString('base64url');
  }

  async orderAndSaveNumbers(adminId: string, dto: OrderNumberDto) {
    const subscription = await this.subscriptionModel
      .findOne({
        adminId: new Types.ObjectId(adminId),
        status: SubscriptionStatus.ACTIVE,
      })
      .populate<{ planId: Plan }>('planId');

    if (!subscription) {
      throw new BadRequestException({
        message: 'You must have an active subscription to order phone numbers',
      });
    }

    const plan = subscription.planId as unknown as Plan;
    const currentPhoneCount = await this.phoneNumberModel.countDocuments({
      adminId: new Types.ObjectId(adminId),
    });

    const requestedCount = dto.phoneNumbers?.length || 0;
    if (currentPhoneCount + requestedCount > plan.maxPhoneNumbers) {
      throw new BadRequestException({
        message: `You have reached the maximum number of phone numbers for your plan (${plan.maxPhoneNumbers}). Current: ${currentPhoneCount}`,
      });
    }

    let messagingProfileId: string | null = null;
    let outboundVoiceProfileId: string | null = null;

    const messagingProfileName = this.configService.get<string>(
      'telnyx.messaging_profile_name',
    );
    const voiceProfileName = this.configService.get<string>(
      'telnyx.voice_profile_name',
    );

    try {
      const messagingProfiles =
        await this.telnyxService.listMessagingProfiles();
      const matched = messagingProfileName
        ? messagingProfiles.find((p) => p.name === messagingProfileName)
        : messagingProfiles[0];
      if (matched) {
        messagingProfileId = matched.id;
        this.logger.log(
          `Using messaging profile: ${matched.name} (${messagingProfileId})`,
          'PhoneNumbersService',
        );
      }
    } catch (error: any) {
      this.logger.error(
        `Failed to fetch messaging profiles: ${error.message}`,
        error.stack,
        'PhoneNumbersService',
      );
    }

    try {
      const voiceProfiles =
        await this.telnyxService.listOutboundVoiceProfiles();
      const matched = voiceProfileName
        ? voiceProfiles.find((p) => p.name === voiceProfileName)
        : voiceProfiles[0];
      if (matched) {
        outboundVoiceProfileId = matched.id;
        this.logger.log(
          `Using outbound voice profile: ${matched.name} (${outboundVoiceProfileId})`,
          'PhoneNumbersService',
        );
      }
    } catch (error: any) {
      this.logger.error(
        `Failed to fetch outbound voice profiles: ${error.message}`,
        error.stack,
        'PhoneNumbersService',
      );
    }

    if (!dto.messagingProfileId && messagingProfileId) {
      dto.messagingProfileId = messagingProfileId;
    }

    const telnyxOrder = await this.telnyxService.orderNumbers(dto);

    const webhookUrl = this.configService.get<string>(
      'telnyx.call_webhook_url',
    );
    const encryptionSecret =
      this.configService.get<string>('encryption.secret');

    const savedNumbers = [];
    for (const phoneNumber of dto.phoneNumbers) {
      const existing = await this.phoneNumberModel.findOne({
        number: phoneNumber,
      });
      if (existing) continue;

      const telnyxResult = await this.telnyxService
        .searchAvailableNumbers({
          countryCode: '',
          contains: phoneNumber.replace('+', ''),
          limit: 1,
        })
        .catch(() => []);

      const costInfo = telnyxResult[0]?.cost_information;
      const regionInfo = telnyxResult[0]?.region_information || [];
      const countryRegion = regionInfo.find(
        (r) => r.region_type === 'country_code',
      );

      const record = new this.phoneNumberModel({
        number: phoneNumber,
        country: countryRegion?.region_name || 'US',
        provider: 'Telnyx',
        providerReference: telnyxOrder?.id || '',
        adminId: new Types.ObjectId(adminId),
        monthlyCost: costInfo?.monthly_cost
          ? parseFloat(costInfo.monthly_cost)
          : 0,
        setupCost: costInfo?.upfront_cost
          ? parseFloat(costInfo.upfront_cost)
          : 0,
        status: PhoneNumberStatus.AVAILABLE,
      });

      const saved = await record.save();

      try {
        const sipUserName = this.generateSipUsername(phoneNumber);
        const sipPassword = this.generateSipPassword();
        const connectionName = `Dialiffy - ${phoneNumber}`;

        const credentialConnection =
          await this.telnyxService.createCredentialConnection({
            connectionName,
            userName: sipUserName,
            password: sipPassword,
            webhookEventUrl: webhookUrl,
            outboundVoiceProfileId: outboundVoiceProfileId || undefined,
          });

        this.logger.log(
          `Created credential connection ${credentialConnection.id} for ${phoneNumber}`,
          'PhoneNumbersService',
        );

        const encryptedPassword = encryptAES(sipPassword, encryptionSecret);

        const sipCredentials = new this.sipCredentialsModel({
          connection_id: credentialConnection.id,
          connection_name: connectionName,
          user_name: sipUserName,
          password: encryptedPassword,
          webhook_event_url: webhookUrl || '',
          webhook_api_version: '2',
          ...(outboundVoiceProfileId && {
            outbound: {
              outbound_voice_profile_id: outboundVoiceProfileId,
            },
          }),
        });

        const savedCredentials = await sipCredentials.save();
        saved.sip_connection = savedCredentials._id as Types.ObjectId;
        await saved.save();

        this.logger.log(
          `Saved SIP credentials and linked to ${phoneNumber}`,
          'PhoneNumbersService',
        );

        try {
          await this.telnyxService.updatePhoneNumberConnection(
            phoneNumber,
            credentialConnection.id,
          );
          this.logger.log(
            `Assigned connection ${credentialConnection.id} to ${phoneNumber} on Telnyx`,
            'PhoneNumbersService',
          );
        } catch (error) {
          this.logger.error(
            `Failed to assign connection to ${phoneNumber} on Telnyx: ${error.message}`,
            error.stack,
            'PhoneNumbersService',
          );
        }

        if (messagingProfileId) {
          try {
            await this.telnyxService.updatePhoneNumberMessaging(
              phoneNumber,
              messagingProfileId,
            );
            this.logger.log(
              `Assigned messaging profile to ${phoneNumber} on Telnyx`,
              'PhoneNumbersService',
            );
          } catch (error) {
            this.logger.error(
              `Failed to assign messaging profile to ${phoneNumber}: ${error.message}`,
              error.stack,
              'PhoneNumbersService',
            );
          }
        }
      } catch (error) {
        this.logger.error(
          `Failed to provision SIP credentials for ${phoneNumber}: ${error.message}`,
          error.stack,
          'PhoneNumbersService',
        );
      }

      savedNumbers.push(saved);
    }

    return {
      telnyxOrder,
      savedNumbers,
    };
  }

  async getMyNumbers(userId: string) {
    // Find user and populate phone number
    const user = await this.userModel
      .findById(userId)
      .populate('phoneNumber')
      .lean();

    if (!user || !user.phoneNumber) {
      return [];
    }

    // Return as array for backward compatibility
    return [user.phoneNumber];
  }

  async getById(id: string) {
    const phoneNumber = await this.phoneNumberModel.findById(id);
    if (!phoneNumber) {
      throw new NotFoundException({
        message: 'Phone number not found',
      });
    }
    return phoneNumber;
  }

  async assignToUser(phoneNumberId: string, userId: string, adminId: string) {
    // Allow admin to assign to self or to their sub-users
    let user;
    if (userId !== adminId) {
      user = await this.usersService.getSubUserById(adminId, userId);
    } else {
      user = await this.userModel.findById(userId);
      if (!user) {
        throw new NotFoundException({
          message: 'User not found',
        });
      }
    }

    const phoneNumber = await this.phoneNumberModel.findOne({
      _id: phoneNumberId,
      adminId: new Types.ObjectId(adminId),
    });

    if (!phoneNumber) {
      throw new NotFoundException({
        message: 'Phone number not found or does not belong to your account',
      });
    }

    if (phoneNumber.status === PhoneNumberStatus.RELEASED) {
      throw new BadRequestException({
        message: 'Phone number has been released and cannot be assigned',
      });
    }

    if (user.phoneNumber && user.phoneNumber.toString() === phoneNumberId) {
      throw new BadRequestException({
        message: 'This phone number is already assigned to this user',
      });
    }

    user.phoneNumber = new Types.ObjectId(phoneNumberId);
    await user.save();

    if (phoneNumber.status !== PhoneNumberStatus.ASSIGNED) {
      phoneNumber.status = PhoneNumberStatus.ASSIGNED;
      await phoneNumber.save();
    }

    return { user, phoneNumber };
  }

  async unassignFromUser(userId: string, adminId: string) {
    if (userId !== adminId) {
      await this.usersService.getSubUserById(adminId, userId);
    }

    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException({ message: 'User not found' });
    }

    if (!user.phoneNumber) {
      throw new BadRequestException({
        message: 'User does not have a phone number assigned',
      });
    }

    const phoneNumberId = user.phoneNumber;
    const phoneNumber = await this.phoneNumberModel.findOne({
      _id: phoneNumberId,
      adminId: new Types.ObjectId(adminId),
    });

    user.phoneNumber = null;
    await user.save();

    if (phoneNumber) {
      const otherAssigneeCount = await this.userModel.countDocuments({
        _id: { $ne: user._id },
        phoneNumber: phoneNumber._id,
      });

      if (otherAssigneeCount === 0 && phoneNumber.status === PhoneNumberStatus.ASSIGNED) {
        phoneNumber.status = PhoneNumberStatus.AVAILABLE;
        await phoneNumber.save();
      }
    }

    return { user, phoneNumber };
  }

  async releaseNumber(phoneNumberId: string, adminId: string) {
    const phoneNumber = await this.phoneNumberModel.findOne({
      _id: phoneNumberId,
      adminId: new Types.ObjectId(adminId),
    });

    if (!phoneNumber) {
      throw new NotFoundException({
        message: 'Phone number not found or does not belong to your account',
      });
    }

    if (phoneNumber.status !== PhoneNumberStatus.ASSIGNED) {
      throw new BadRequestException({
        message: 'Phone number is not assigned to any user',
      });
    }

    await this.userModel.updateMany(
      { phoneNumber: new Types.ObjectId(phoneNumberId) },
      { $set: { phoneNumber: null } },
    );

    phoneNumber.status = PhoneNumberStatus.AVAILABLE;
    await phoneNumber.save();

    return { phoneNumber };
  }

  async assertAdminOwns(phoneNumberId: string, adminId: string): Promise<void> {
    const found = await this.phoneNumberModel
      .findOne({
        _id: new Types.ObjectId(phoneNumberId),
        adminId: new Types.ObjectId(adminId),
      })
      .lean()
      .exec();
    if (!found) {
      throw new ForbiddenException('Phone number does not belong to your account');
    }
  }

  async toggleRecording(phoneNumberId: string, recordingEnabled: boolean) {
    const phoneNumber = await this.phoneNumberModel.findById(phoneNumberId);
    if (!phoneNumber) {
      throw new NotFoundException('Phone number not found');
    }
    phoneNumber.recordingEnabled = recordingEnabled;
    await phoneNumber.save();
    return { recordingEnabled: phoneNumber.recordingEnabled };
  }
}
