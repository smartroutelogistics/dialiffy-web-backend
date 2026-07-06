import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { plainToClass } from 'class-transformer';
import { Contact } from '@/libs/schemas/contact.schema';
import { ContactSerializer } from './serializers/contact.serializer';

export interface ICreateContact {
  userId: Types.ObjectId;
  adminId: Types.ObjectId;
  phoneNumberId: Types.ObjectId;
  phoneNumber: string;
  name: string;
  email?: string;
  organization?: string;
  note?: string;
}

export interface IUpdateContact {
  name?: string;
  email?: string;
  organization?: string;
  note?: string;
}

export interface IContactFilters {
  search?: string;
}

export interface IPaginationOptions {
  page?: number;
  limit?: number;
}

export interface IBulkImportContact {
  phoneNumber: string;
  name: string;
  email?: string;
  organization?: string;
  note?: string;
}

export interface IBulkImportResult {
  imported: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

@Injectable()
export class ContactsService {
  constructor(
    @InjectModel(Contact.name)
    private readonly contactModel: Model<Contact>,
  ) {}

  private serializeContact(contact: Partial<Contact>) {
    return plainToClass(ContactSerializer, contact, {
      excludeExtraneousValues: true,
    });
  }

  async create(data: ICreateContact): Promise<Contact> {
    try {
      const contact = new this.contactModel(data);
      return await contact.save();
    } catch (error) {
      if (error.code === 11000) {
        const existing = await this.contactModel
          .findOne({ phoneNumberId: data.phoneNumberId, phoneNumber: data.phoneNumber })
          .lean()
          .exec();
        throw new ConflictException({
          message: `A contact with phone number ${data.phoneNumber} already exists`,
          existing: existing ? this.serializeContact(existing) : null,
        });
      }
      throw error;
    }
  }

  async bulkCreate(
    userId: Types.ObjectId,
    adminId: Types.ObjectId,
    phoneNumberId: Types.ObjectId,
    contacts: IBulkImportContact[],
  ): Promise<IBulkImportResult> {
    let imported = 0;
    let skipped = 0;
    const errors: { row: number; reason: string }[] = [];

    for (let i = 0; i < contacts.length; i++) {
      const row = i + 1;
      const item = contacts[i];
      try {
        await this.create({ ...item, userId, adminId, phoneNumberId });
        imported++;
      } catch (error) {
        skipped++;
        if (error instanceof ConflictException) {
          errors.push({ row, reason: `Duplicate phone number: ${item.phoneNumber}` });
        } else {
          errors.push({ row, reason: error.message || 'Unknown error' });
        }
      }
    }

    return { imported, skipped, errors };
  }

  async findByUser(
    userId: Types.ObjectId,
    filters: IContactFilters = {},
    pagination: IPaginationOptions = {},
  ): Promise<{ data: ContactSerializer[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 50 } = pagination;
    const skip = (page - 1) * limit;

    const query: any = { userId };

    if (filters.search) {
      query.$or = [
        { name: { $regex: filters.search, $options: 'i' } },
        { phoneNumber: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } },
        { organization: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.contactModel
        .find(query)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.contactModel.countDocuments(query).exec(),
    ]);

    return {
      data: data.map((item) => this.serializeContact(item)),
      total,
      page,
      limit,
    };
  }

  async findByAdmin(
    adminId: Types.ObjectId,
    filters: IContactFilters = {},
    pagination: IPaginationOptions = {},
  ): Promise<{ data: ContactSerializer[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 50 } = pagination;
    const skip = (page - 1) * limit;

    const query: any = { adminId };

    if (filters.search) {
      query.$or = [
        { name: { $regex: filters.search, $options: 'i' } },
        { phoneNumber: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } },
        { organization: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.contactModel
        .find(query)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .populate('phoneNumberId', 'number')
        .lean()
        .exec(),
      this.contactModel.countDocuments(query).exec(),
    ]);

    return {
      data: data.map((item) => this.serializeContact(item)),
      total,
      page,
      limit,
    };
  }

  async findById(
    id: string,
    userId: Types.ObjectId,
  ): Promise<ContactSerializer> {
    const contact = await this.contactModel
      .findOne({ _id: id, userId })
      .lean()
      .exec();

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    return this.serializeContact(contact);
  }

  async findByPhoneNumber(
    userId: Types.ObjectId,
    phoneNumber: string,
  ): Promise<Contact | null> {
    return this.contactModel.findOne({ userId, phoneNumber }).lean().exec();
  }

  /**
   * Resolve a set of phone numbers to contact names for a given user or admin.
   * Returns a Map<phoneNumber, contactName>.
   * Only phone numbers that have a saved contact are included in the map.
   */
  async resolveContactNames(
    filter: { userId?: Types.ObjectId; adminId?: Types.ObjectId },
    phoneNumbers: string[],
  ): Promise<Map<string, string>> {
    if (phoneNumbers.length === 0) return new Map();
    const query: any = { phoneNumber: { $in: phoneNumbers } };
    if (filter.userId) query.userId = filter.userId;
    else if (filter.adminId) query.adminId = filter.adminId;
    const contacts = await this.contactModel
      .find(query)
      .select('phoneNumber name')
      .lean()
      .exec();
    const map = new Map<string, string>();
    contacts.forEach((c) => map.set(c.phoneNumber, c.name));
    return map;
  }

  async findByPhoneNumberId(
    phoneNumberId: Types.ObjectId,
    filters: IContactFilters = {},
    pagination: IPaginationOptions = {},
  ): Promise<{ data: ContactSerializer[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 50 } = pagination;
    const skip = (page - 1) * limit;

    const query: any = { phoneNumberId };

    if (filters.search) {
      query.$or = [
        { name: { $regex: filters.search, $options: 'i' } },
        { phoneNumber: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } },
        { organization: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.contactModel
        .find(query)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .populate('phoneNumberId', 'number')
        .lean()
        .exec(),
      this.contactModel.countDocuments(query).exec(),
    ]);

    return {
      data: data.map((item) => this.serializeContact(item)),
      total,
      page,
      limit,
    };
  }

  async findByIdAndPhoneNumberId(
    id: string,
    phoneNumberId: Types.ObjectId,
  ): Promise<ContactSerializer> {
    const contact = await this.contactModel
      .findOne({ _id: id, phoneNumberId })
      .lean()
      .exec();
    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    return this.serializeContact(contact);
  }

  async updateByIdAndPhoneNumberId(
    id: string,
    phoneNumberId: Types.ObjectId,
    data: IUpdateContact,
  ): Promise<ContactSerializer> {
    const contact = await this.contactModel
      .findOneAndUpdate(
        { _id: id, phoneNumberId },
        { $set: data },
        { new: true },
      )
      .lean()
      .exec();
    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    return this.serializeContact(contact);
  }

  async deleteByIdAndPhoneNumberId(
    id: string,
    phoneNumberId: Types.ObjectId,
  ): Promise<void> {
    const result = await this.contactModel.deleteOne({
      _id: new Types.ObjectId(id),
      phoneNumberId,
    });
    if (result.deletedCount === 0) {
      throw new NotFoundException('Contact not found');
    }
  }

  async resolveContactNamesByPhoneNumberId(
    phoneNumberId: Types.ObjectId,
    phoneNumbers: string[],
  ): Promise<Map<string, string>> {
    if (phoneNumbers.length === 0) return new Map();
    const contacts = await this.contactModel
      .find({ phoneNumberId, phoneNumber: { $in: phoneNumbers } })
      .select('phoneNumber name')
      .lean()
      .exec();
    const map = new Map<string, string>();
    contacts.forEach((c) => map.set(c.phoneNumber, c.name));
    return map;
  }

  async update(
    id: string,
    userId: Types.ObjectId,
    data: IUpdateContact,
  ): Promise<ContactSerializer> {
    const contact = await this.contactModel
      .findOneAndUpdate(
        { _id: id, userId },
        { $set: data },
        { new: true },
      )
      .lean()
      .exec();

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    return this.serializeContact(contact);
  }

  async delete(id: string, userId: Types.ObjectId): Promise<void> {
    const result = await this.contactModel.deleteOne({
      _id: new Types.ObjectId(id),
      userId,
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Contact not found');
    }
  }
}
