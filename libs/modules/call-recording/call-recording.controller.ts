import {
  Controller,
  Get,
  Delete,
  Query,
  Param,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { RBACGuard } from '@/libs/modules/auth/guards/rbac.guard';
import { AllowRoles } from '@/libs/modules/auth/decorators/allow-roles.decorator';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { ParseMongoObjectIdPipe } from '@/libs/common/pipes/parse-mongo-object-id.pipe';
import { CallRecordingService } from './call-recording.service';
import { GetCallRecordingsDto } from './dtos/get-call-recordings.dto';

@ApiTags('Call Recordings')
@Controller('call-recordings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RBACGuard)
export class CallRecordingController {
  constructor(
    private readonly callRecordingService: CallRecordingService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List recordings' })
  findAll(@GetUser() user: any, @Query() query: GetCallRecordingsDto) {
    const isAdmin =
      user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN;
    return this.callRecordingService.findAll(
      new Types.ObjectId(user.id),
      isAdmin,
      query,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get recording by ID' })
  findById(@Param('id', ParseMongoObjectIdPipe) id: string) {
    return this.callRecordingService.findById(id);
  }

  @Get('call/:callSessionId')
  @ApiOperation({ summary: 'Get recording for a call session' })
  findByCallSessionId(@Param('callSessionId') callSessionId: string) {
    return this.callRecordingService.findByCallSessionId(callSessionId);
  }

  @Delete(':id')
  @AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete a recording (admin only)' })
  delete(
    @Param('id', ParseMongoObjectIdPipe) id: string,
    @GetUser() user: any,
  ) {
    if (
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Only admins can delete recordings');
    }
    return this.callRecordingService.delete(id);
  }
}
