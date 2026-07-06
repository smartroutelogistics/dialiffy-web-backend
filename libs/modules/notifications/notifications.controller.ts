import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';
import { SubscribePushDto } from './dtos/subscribe-push.dto';
import { UnsubscribePushDto } from './dtos/unsubscribe-push.dto';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';

@ApiTags('Notifications')
@Controller('notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly pushService: PushService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get paginated notifications' })
  async getNotifications(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @GetUser() requestUser?: any,
  ) {
    return this.notificationsService.getNotifications(
      new Types.ObjectId(requestUser.id),
      { page: page || 1, limit: limit || 20 },
    );
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count' })
  async getUnreadCount(@GetUser() requestUser: any) {
    const count = await this.notificationsService.getUnreadCount(
      new Types.ObjectId(requestUser.id),
    );
    return { count };
  }

  @Patch(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markAsRead(
    @Param('id') notificationId: string,
    @GetUser() requestUser: any,
  ) {
    await this.notificationsService.markAsRead(
      notificationId,
      new Types.ObjectId(requestUser.id),
    );
  }

  @Patch('read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllAsRead(@GetUser() requestUser: any) {
    await this.notificationsService.markAllAsRead(
      new Types.ObjectId(requestUser.id),
    );
  }

  @Post('push/subscribe')
  @ApiOperation({ summary: 'Subscribe to push notifications' })
  async subscribePush(
    @Body() dto: SubscribePushDto,
    @GetUser() requestUser: any,
  ) {
    await this.pushService.subscribe(
      new Types.ObjectId(requestUser.id),
      dto.fcmToken,
      dto.userAgent,
    );
    return { subscribed: true };
  }

  @Delete('push/unsubscribe')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unsubscribe from push notifications' })
  async unsubscribePush(
    @Body() dto: UnsubscribePushDto,
    @GetUser() requestUser: any,
  ) {
    await this.pushService.unsubscribe(
      new Types.ObjectId(requestUser.id),
      dto.fcmToken,
    );
  }
}
