import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ParseMongoObjectIdPipe } from '@/libs/common/pipes/parse-mongo-object-id.pipe';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { RequestUser } from '@/libs/common/types/request-user.type';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RBACGuard } from '../../auth/guards/rbac.guard';
import { AllowRoles } from '../../auth/decorators/allow-roles.decorator';
import { PhoneNumbersService } from '../phone-numbers.service';
import { SipCredentialsService } from '../sip-credentials.service';
import { CreatePhoneNumberDto } from '../dtos/create-phone-number.dto';
import { CreateSipCredentialsDto } from '../dtos/create-sip-credentials.dto';
import { AssignPhoneNumberDto } from '../dtos/assign-phone-number.dto';
import { GetPhoneNumbersQueryDto } from '../dtos/get-phone-numbers.query.dto';
import { SearchAvailableNumbersDto } from '../../telnyx/dtos/search-numbers.dto';
import { OrderNumberDto } from '../../telnyx/dtos/order-number.dto';
import { ToggleRecordingDto } from '../../call-recording/dtos/toggle-recording.dto';

@ApiTags('phone-numbers')
@Controller('phone-numbers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RBACGuard)
export class PhoneNumbersController {
  constructor(
    private readonly phoneNumbersService: PhoneNumbersService,
    private readonly sipCredentialsService: SipCredentialsService,
  ) {}

  @AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Get('telnyx/available')
  searchAvailableNumbers(@Query() query: SearchAvailableNumbersDto) {
    return this.phoneNumbersService.searchTelnyxNumbers(query);
  }

  @AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post('telnyx/order')
  orderNumbers(
    @GetUser() user: RequestUser,
    @Body() data: OrderNumberDto,
  ) {
    return this.phoneNumbersService.orderAndSaveNumbers(user.id, data);
  }

  @AllowRoles(UserRole.USER)
  @Get('my-numbers')
  getMyNumbers(@GetUser() user: RequestUser) {
    return this.phoneNumbersService.getMyNumbers(user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post()
  create(
    @GetUser() user: RequestUser,
    @Body() data: CreatePhoneNumberDto,
  ) {
    return this.phoneNumbersService.create(user.id, data);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get()
  getAll(
    @GetUser() user: RequestUser,
    @Query() query: GetPhoneNumbersQueryDto,
  ) {
    return this.phoneNumbersService.get(user.id, query);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get(':id')
  getById(@Param('id', ParseMongoObjectIdPipe) id: string) {
    return this.phoneNumbersService.getById(id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Patch(':id/assign')
  assign(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
    @Body() data: AssignPhoneNumberDto,
  ) {
    return this.phoneNumbersService.assignToUser(id, data.userId, user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Patch(':id/release')
  release(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
  ) {
    return this.phoneNumbersService.releaseNumber(id, user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Patch('users/:userId/unassign')
  unassignFromUser(
    @GetUser() admin: RequestUser,
    @Param('userId', ParseMongoObjectIdPipe) userId: string,
  ) {
    return this.phoneNumbersService.unassignFromUser(userId, admin.id);
  }

  @AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post(':id/sip-credentials')
  createSipCredentials(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
    @Body() data: CreateSipCredentialsDto,
  ) {
    return this.sipCredentialsService.createAndLinkToPhoneNumber(
      id,
      user.id,
      data,
    );
  }

  @AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id/recording')
  @ApiOperation({ summary: 'Toggle call recording on/off for a phone number' })
  toggleRecording(
    @Param('id', ParseMongoObjectIdPipe) id: string,
    @Body() data: ToggleRecordingDto,
  ) {
    return this.phoneNumbersService.toggleRecording(id, data.recordingEnabled);
  }

  @AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Get(':id/sip-credentials')
  getSipCredentials(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
  ) {
    return this.sipCredentialsService.getByPhoneNumberId(id, user.id);
  }
}
