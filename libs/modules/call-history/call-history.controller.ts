import {
  Controller,
  Get,
  Post,
  Query,
  Param,
  ForbiddenException,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { CallHistoryService } from './call-history.service';
import { GetCallHistoryDto } from './dtos/get-call-history.dto';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PhoneNumber } from '@/libs/schemas/phone-number.schema';
import { PhoneNumberResolverService } from '@/libs/modules/users/services/phone-number-resolver.service';
import { PhoneNumbersService } from '@/libs/modules/phone-numbers/phone-numbers.service';

@ApiTags('Call History')
@Controller('call-history')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CallHistoryController {
  constructor(
    private readonly callHistoryService: CallHistoryService,
    private readonly phoneNumberResolverService: PhoneNumberResolverService,
    private readonly phoneNumbersService: PhoneNumbersService,
    @InjectModel(PhoneNumber.name)
    private readonly phoneNumberModel: Model<PhoneNumber>,
  ) {}

  @Get('/')
  @ApiOperation({ summary: 'Get call history scoped to the caller phone number' })
  async list(
    @Query() query: GetCallHistoryDto,
    @GetUser() requestUser: any,
  ) {
    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    const filters: any = {};

    if (query.direction) filters.direction = query.direction;
    if (query.status) filters.status = query.status;
    if (query.search) filters.search = query.search;
    if (query.startDate) filters.startDate = new Date(query.startDate);
    if (query.endDate) filters.endDate = new Date(query.endDate);

    return this.callHistoryService.findByCallerPhoneNumber(phoneNumberId, filters, {
      page: query.page,
      limit: query.limit,
    });
  }

  @Post(':id/claim-answer')
  @ApiOperation({ summary: 'Claim an inbound call as the answering user' })
  async claimAnswer(
    @Param('id') id: string,
    @GetUser() requestUser: any,
  ) {
    const userId = new Types.ObjectId(requestUser.id);
    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    return this.callHistoryService.claimAnswer(id, phoneNumberId, userId);
  }

  @Get('phone/:phoneNumberId')
  @ApiOperation({ summary: 'Get call history for a specific phone number' })
  async getCallHistoryByPhoneNumber(
    @Param('phoneNumberId') phoneNumberId: string,
    @Query() query: GetCallHistoryDto,
    @GetUser() user: any,
  ) {
    await this.verifyPhoneNumberAccess(phoneNumberId, user);

    const filters: any = {};

    if (query.direction) {
      filters.direction = query.direction;
    }

    if (query.status) {
      filters.status = query.status;
    }

    if (query.search) {
      filters.search = query.search;
    }

    if (query.startDate) {
      filters.startDate = new Date(query.startDate);
    }

    if (query.endDate) {
      filters.endDate = new Date(query.endDate);
    }

    return this.callHistoryService.findByPhoneNumber(
      new Types.ObjectId(phoneNumberId),
      filters,
      {
        page: query.page,
        limit: query.limit,
      },
    );
  }

  @Get('user')
  @ApiOperation({ summary: 'Get call history for current user' })
  async getUserCallHistory(
    @Query() query: GetCallHistoryDto,
    @GetUser() user: any,
  ) {
    const filters: any = {};

    if (query.phoneNumberId) {
      await this.verifyPhoneNumberAccess(query.phoneNumberId, user);
      filters.phoneNumberId = new Types.ObjectId(query.phoneNumberId);
    }

    if (query.direction) {
      filters.direction = query.direction;
    }

    if (query.status) {
      filters.status = query.status;
    }

    if (query.search) {
      filters.search = query.search;
    }

    if (query.startDate) {
      filters.startDate = new Date(query.startDate);
    }

    if (query.endDate) {
      filters.endDate = new Date(query.endDate);
    }

    return this.callHistoryService.findByUser(
      new Types.ObjectId(user.id),
      filters,
      {
        page: query.page,
        limit: query.limit,
      },
    );
  }

  @Get('admin')
  @ApiOperation({ summary: 'Get call history for all users (admin only)' })
  async getAdminCallHistory(
    @Query() query: GetCallHistoryDto,
    @GetUser() user: any,
  ) {
    if (!this.isAdmin(user)) {
      throw new ForbiddenException('Only admins can access all call history');
    }

    const filters: any = {};

    if (query.phoneNumberId) {
      await this.phoneNumbersService.assertAdminOwns(query.phoneNumberId, user.id);
      filters.phoneNumberId = new Types.ObjectId(query.phoneNumberId);
    }

    if (query.direction) {
      filters.direction = query.direction;
    }

    if (query.status) {
      filters.status = query.status;
    }

    if (query.search) {
      filters.search = query.search;
    }

    if (query.startDate) {
      filters.startDate = new Date(query.startDate);
    }

    if (query.endDate) {
      filters.endDate = new Date(query.endDate);
    }

    return this.callHistoryService.findByAdmin(
      new Types.ObjectId(user.id),
      filters,
      {
        page: query.page,
        limit: query.limit,
      },
    );
  }

  private async verifyPhoneNumberAccess(
    phoneNumberId: string,
    user: any,
  ): Promise<void> {
    const phoneNumber = await this.phoneNumberModel
      .findById(phoneNumberId)
      .lean()
      .exec();

    if (!phoneNumber) {
      throw new NotFoundException('Phone number not found');
    }

    if (this.isAdmin(user)) {
      const ownsNumber =
        phoneNumber.adminId?.toString() === user.id?.toString();
      if (!ownsNumber) {
        throw new ForbiddenException(
          'You do not have access to this phone number',
        );
      }
      return;
    }

    const hasAccess = user.phoneNumber?.toString() === phoneNumberId;
    if (!hasAccess) {
      throw new ForbiddenException(
        'You do not have access to this phone number',
      );
    }
  }

  private isAdmin(user: any): boolean {
    return user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN;
  }
}
