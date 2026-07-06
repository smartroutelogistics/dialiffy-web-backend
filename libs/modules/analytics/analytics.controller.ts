import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { Types } from 'mongoose';
import * as Papa from 'papaparse';
import { AnalyticsService } from './analytics.service';
import { AnalyticsFiltersDto } from './dtos/analytics-filters.dto';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { RBACGuard } from '@/libs/modules/auth/guards/rbac.guard';
import { AllowRoles } from '@/libs/modules/auth/decorators/allow-roles.decorator';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { UserRole } from '@/libs/common/enums/user-role.enum';

@ApiTags('Analytics')
@Controller('analytics')
@UseGuards(JwtAuthGuard, RBACGuard)
@AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
@ApiBearerAuth()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('calls')
  @ApiOperation({ summary: 'Get call analytics (admin only)' })
  async getCallAnalytics(
    @Query() filters: AnalyticsFiltersDto,
    @GetUser() user: any,
  ) {
    return this.analyticsService.getCallAnalytics(
      new Types.ObjectId(user.id),
      filters,
    );
  }

  @Get('messages')
  @ApiOperation({ summary: 'Get message analytics (admin only)' })
  async getMessageAnalytics(
    @Query() filters: AnalyticsFiltersDto,
    @GetUser() user: any,
  ) {
    return this.analyticsService.getMessageAnalytics(
      new Types.ObjectId(user.id),
      filters,
    );
  }

  @Get('users-performance')
  @ApiOperation({ summary: 'Get per-user performance metrics (admin only)' })
  async getUserPerformance(
    @Query() filters: AnalyticsFiltersDto,
    @GetUser() user: any,
  ) {
    return this.analyticsService.getUserPerformance(
      new Types.ObjectId(user.id),
      filters,
    );
  }

  @Get('calls/export')
  @ApiOperation({ summary: 'Export call history as CSV (admin only)' })
  async exportCallsCsv(
    @Query() filters: AnalyticsFiltersDto,
    @GetUser() user: any,
    @Res() res: Response,
  ) {
    const rows = await this.analyticsService.exportCallsCsv(
      new Types.ObjectId(user.id),
      filters,
    );

    const csv = Papa.unparse(rows);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=call-history.csv',
    );
    res.send(csv);
  }

  @Get('messages/export')
  @ApiOperation({ summary: 'Export messages as CSV (admin only)' })
  async exportMessagesCsv(
    @Query() filters: AnalyticsFiltersDto,
    @GetUser() user: any,
    @Res() res: Response,
  ) {
    const rows = await this.analyticsService.exportMessagesCsv(
      new Types.ObjectId(user.id),
      filters,
    );

    const csv = Papa.unparse(rows);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=messages.csv');
    res.send(csv);
  }
}
