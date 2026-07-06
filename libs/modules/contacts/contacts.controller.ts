import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Model, Types } from 'mongoose';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dtos/create-contact.dto';
import { UpdateContactDto } from './dtos/update-contact.dto';
import { GetContactsDto } from './dtos/get-contacts.dto';
import { BulkImportContactsDto } from './dtos/bulk-import-contacts.dto';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { User } from '@/libs/schemas/user.schema';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { PhoneNumberResolverService } from '@/libs/modules/users/services/phone-number-resolver.service';
import { PhoneNumbersService } from '@/libs/modules/phone-numbers/phone-numbers.service';

@ApiTags('Contacts')
@Controller('contacts')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ContactsController {
  constructor(
    private readonly contactsService: ContactsService,
    private readonly phoneNumberResolverService: PhoneNumberResolverService,
    private readonly phoneNumbersService: PhoneNumbersService,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new contact' })
  async create(
    @Body() dto: CreateContactDto,
    @GetUser() requestUser: any,
  ) {
    const { userId, adminId } = await this.resolveIds(requestUser);
    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    return this.contactsService.create({
      userId,
      adminId,
      phoneNumberId,
      phoneNumber: dto.phoneNumber,
      name: dto.name,
      email: dto.email,
      organization: dto.organization,
      note: dto.note,
    });
  }

  @Post('bulk')
  @ApiOperation({ summary: 'Bulk import contacts from a CSV-parsed array' })
  async bulkImport(
    @Body() dto: BulkImportContactsDto,
    @GetUser() requestUser: any,
  ) {
    const { userId, adminId } = await this.resolveIds(requestUser);
    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    return this.contactsService.bulkCreate(userId, adminId, phoneNumberId, dto.contacts);
  }

  @Get()
  @ApiOperation({ summary: 'List contacts for the current user' })
  async findAll(
    @Query() query: GetContactsDto,
    @GetUser() requestUser: any,
  ) {
    const { isAdmin, adminId } = await this.resolveIds(requestUser);

    if (isAdmin) {
      const phoneNumberId = query.phoneNumberId;
      if (phoneNumberId) {
        await this.phoneNumbersService.assertAdminOwns(phoneNumberId, requestUser.id);
        return this.contactsService.findByPhoneNumberId(
          new Types.ObjectId(phoneNumberId),
          { search: query.search },
          { page: query.page, limit: query.limit },
        );
      }
      return this.contactsService.findByAdmin(
        adminId,
        { search: query.search },
        { page: query.page, limit: query.limit },
      );
    }

    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    return this.contactsService.findByPhoneNumberId(
      phoneNumberId,
      { search: query.search },
      { page: query.page, limit: query.limit },
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single contact by ID' })
  async findOne(
    @Param('id') id: string,
    @GetUser() requestUser: any,
  ) {
    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    return this.contactsService.findByIdAndPhoneNumberId(id, phoneNumberId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a contact' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateContactDto,
    @GetUser() requestUser: any,
  ) {
    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    return this.contactsService.updateByIdAndPhoneNumberId(id, phoneNumberId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a contact' })
  async remove(
    @Param('id') id: string,
    @GetUser() requestUser: any,
  ) {
    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    await this.contactsService.deleteByIdAndPhoneNumberId(id, phoneNumberId);
  }

  private async resolveIds(requestUser: any): Promise<{
    userId: Types.ObjectId;
    adminId: Types.ObjectId;
    isAdmin: boolean;
  }> {
    const isAdmin = requestUser.role === UserRole.ADMIN || requestUser.role === UserRole.SUPER_ADMIN;

    if (isAdmin) {
      const id = new Types.ObjectId(requestUser.id);
      return { userId: id, adminId: id, isAdmin: true };
    }

    const user = await this.userModel
      .findById(requestUser.id)
      .select('parentAdmin')
      .lean()
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.parentAdmin) {
      throw new ForbiddenException('User is not associated with an admin account');
    }

    return {
      userId: new Types.ObjectId(requestUser.id),
      adminId: new Types.ObjectId(user.parentAdmin),
      isAdmin: false,
    };
  }
}
