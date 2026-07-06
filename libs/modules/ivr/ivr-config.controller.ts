import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { IvrConfigService } from './ivr-config.service';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';

@ApiTags('IVR Config')
@Controller('ivr-config')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class IvrConfigController {
  constructor(private readonly ivrConfigService: IvrConfigService) {}

  @Post()
  @ApiOperation({ summary: 'Create IVR config for a phone number' })
  async create(@Body() body: any, @GetUser() user: any) {
    this.ensureAdmin(user);

    return this.ivrConfigService.create({
      phoneNumberId: new Types.ObjectId(body.phoneNumberId),
      adminId: new Types.ObjectId(user.id),
      greetingText: body.greetingText,
      greetingVoice: body.greetingVoice,
      greetingLanguage: body.greetingLanguage,
      invalidInputText: body.invalidInputText,
      timeoutText: body.timeoutText,
      timeoutSeconds: body.timeoutSeconds,
      maxRetries: body.maxRetries,
      fallbackAction: body.fallbackAction,
      fallbackTransferTo: body.fallbackTransferTo,
      options: body.options,
      enabled: body.enabled,
    });
  }

  @Get('phone/:phoneNumberId')
  @ApiOperation({ summary: 'Get IVR config for a phone number' })
  async getByPhoneNumber(
    @Param('phoneNumberId') phoneNumberId: string,
    @GetUser() user: any,
  ) {
    this.ensureAdmin(user);

    return this.ivrConfigService.findByPhoneNumberId(
      new Types.ObjectId(phoneNumberId),
    );
  }

  @Get('admin')
  @ApiOperation({ summary: 'Get all IVR configs for current admin' })
  async getByAdmin(@GetUser() user: any) {
    this.ensureAdmin(user);

    return this.ivrConfigService.findByAdmin(new Types.ObjectId(user.id));
  }

  @Put('phone/:phoneNumberId')
  @ApiOperation({ summary: 'Update IVR config for a phone number' })
  async update(
    @Param('phoneNumberId') phoneNumberId: string,
    @Body() body: any,
    @GetUser() user: any,
  ) {
    this.ensureAdmin(user);

    return this.ivrConfigService.update(new Types.ObjectId(phoneNumberId), body);
  }

  @Patch('phone/:phoneNumberId/toggle')
  @ApiOperation({ summary: 'Enable or disable IVR for a phone number' })
  async toggle(
    @Param('phoneNumberId') phoneNumberId: string,
    @Body() body: { enabled: boolean },
    @GetUser() user: any,
  ) {
    this.ensureAdmin(user);

    return this.ivrConfigService.toggleEnabled(
      new Types.ObjectId(phoneNumberId),
      body.enabled,
    );
  }

  @Delete('phone/:phoneNumberId')
  @ApiOperation({ summary: 'Delete IVR config for a phone number' })
  async delete(
    @Param('phoneNumberId') phoneNumberId: string,
    @GetUser() user: any,
  ) {
    this.ensureAdmin(user);

    await this.ivrConfigService.delete(new Types.ObjectId(phoneNumberId));
    return { deleted: true };
  }

  private ensureAdmin(user: any): void {
    if (user.role !== 'admin') {
      throw new ForbiddenException('Only admins can manage IVR configs');
    }
  }
}
