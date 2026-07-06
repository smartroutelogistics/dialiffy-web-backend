import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import { SipCredentials } from '@/libs/schemas/sip-credentials.schema';
import { PhoneNumber } from '@/libs/schemas/phone-number.schema';
import { CreateSipCredentialsDto } from './dtos/create-sip-credentials.dto';
import { encryptAES } from '@/libs/common/helpers/crypto/aes.helper';

@Injectable()
export class SipCredentialsService {
  constructor(
    @InjectModel(SipCredentials.name)
    private sipCredentialsModel: Model<SipCredentials>,
    @InjectModel(PhoneNumber.name)
    private phoneNumberModel: Model<PhoneNumber>,
    private readonly configService: ConfigService,
  ) {}

  async createAndLinkToPhoneNumber(
    phoneNumberId: string,
    adminId: string,
    data: CreateSipCredentialsDto,
  ) {
    // Verify phone number exists and belongs to admin
    const phoneNumber = await this.phoneNumberModel.findOne({
      _id: phoneNumberId,
      adminId: new Types.ObjectId(adminId),
    });

    if (!phoneNumber) {
      throw new NotFoundException({
        message: 'Phone number not found or does not belong to your account',
      });
    }

    // Check if connection_id already exists
    const existingCredentials = await this.sipCredentialsModel.findOne({
      connection_id: data.connection_id,
    });

    if (existingCredentials) {
      throw new BadRequestException({
        message: 'SIP credentials with this connection_id already exist',
      });
    }

    // Encrypt the password before saving using AES
    const encryptionSecret = this.configService.get<string>('encryption.secret');
    const encryptedPassword = encryptAES(data.password, encryptionSecret);

    // Create SIP credentials
    const sipCredentials = new this.sipCredentialsModel({
      ...data,
      password: encryptedPassword,
    });

    const savedCredentials = await sipCredentials.save();

    // Link to phone number
    phoneNumber.sip_connection = savedCredentials._id as Types.ObjectId;
    await phoneNumber.save();

    return {
      sipCredentials: savedCredentials,
      phoneNumber,
    };
  }

  async getByConnectionId(connectionId: string) {
    const credentials = await this.sipCredentialsModel.findOne({
      connection_id: connectionId,
    });

    if (!credentials) {
      throw new NotFoundException({
        message: 'SIP credentials not found',
      });
    }

    return credentials;
  }

  async getByPhoneNumberId(phoneNumberId: string, adminId: string) {
    const phoneNumber = await this.phoneNumberModel
      .findOne({
        _id: phoneNumberId,
        adminId: new Types.ObjectId(adminId),
      })
      .populate('sip_connection');

    if (!phoneNumber) {
      throw new NotFoundException({
        message: 'Phone number not found or does not belong to your account',
      });
    }

    if (!phoneNumber.sip_connection) {
      throw new NotFoundException({
        message: 'No SIP credentials linked to this phone number',
      });
    }

    return phoneNumber.sip_connection;
  }
}
