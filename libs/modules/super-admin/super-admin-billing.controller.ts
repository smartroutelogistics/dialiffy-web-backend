import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ParseMongoObjectIdPipe } from '@/libs/common/pipes/parse-mongo-object-id.pipe';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { RBACGuard } from '@/libs/modules/auth/guards/rbac.guard';
import { AllowRoles } from '@/libs/modules/auth/decorators/allow-roles.decorator';
import { Plan } from '@/libs/schemas/plan.schema';
import { PlanType } from '@/libs/common/enums/plan-type.enum';
import { SubscriptionService } from '@/libs/modules/billing/subscription.service';
import { CreditsService } from '@/libs/modules/billing/credits.service';
import { CreatePlanDto } from '@/libs/modules/billing/dtos/create-plan.dto';
import { CreateManualSubscriptionDto } from '@/libs/modules/billing/dtos/create-manual-subscription.dto';
import { ManualCreditAllocationDto } from '@/libs/modules/billing/dtos/manual-credit-allocation.dto';
import { GetTransactionsQueryDto } from '@/libs/modules/billing/dtos/get-transactions-query.dto';

@ApiTags('super-admin-billing')
@Controller('super-admin/billing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RBACGuard)
export class SuperAdminBillingController {
  constructor(
    @InjectModel(Plan.name)
    private readonly planModel: Model<Plan>,
    private readonly subscriptionService: SubscriptionService,
    private readonly creditsService: CreditsService,
  ) {}

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Get('plans')
  @ApiOperation({ summary: 'List all plans' })
  async getPlans() {
    return this.planModel.find().sort({ createdAt: -1 });
  }

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Post('plans')
  @ApiOperation({ summary: 'Create a custom Enterprise plan (manual billing only, no Stripe)' })
  async createPlan(@Body() data: CreatePlanDto) {
    const slug = `enterprise-${Date.now()}`;

    return this.planModel.create({
      name: data.name,
      slug,
      type: PlanType.CUSTOM,
      price: data.price,
      maxPhoneNumbers: data.maxPhoneNumbers,
      maxUsers: data.maxUsers,
      isActive: true,
      assignedAdminId: data.assignedAdminId
        ? new Types.ObjectId(data.assignedAdminId)
        : undefined,
    });
  }

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Patch('plans/:id')
  @ApiOperation({ summary: 'Update a custom plan' })
  async updatePlan(
    @Param('id', ParseMongoObjectIdPipe) id: string,
    @Body() data: Partial<CreatePlanDto>,
  ) {
    const plan = await this.planModel.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true },
    );
    if (!plan) {
      throw new NotFoundException({ message: 'Plan not found' });
    }
    return plan;
  }

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Post('subscriptions')
  @ApiOperation({ summary: 'Manually create a subscription for an admin' })
  createManualSubscription(@Body() data: CreateManualSubscriptionDto) {
    return this.subscriptionService.createManualSubscription({
      adminId: data.adminId,
      planId: data.planId,
      periodStart: new Date(data.periodStart),
      periodEnd: new Date(data.periodEnd),
    });
  }

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Post('credits')
  @ApiOperation({ summary: 'Manually allocate wallet credits to an admin' })
  async allocateCredits(@Body() data: ManualCreditAllocationDto) {
    await this.creditsService.addWalletCredits(
      data.adminId,
      data.amount,
      'manual-super-admin',
    );
    return {
      message: `$${data.amount} credits allocated to admin ${data.adminId}`,
      walletBalance: await this.creditsService.getWalletBalance(data.adminId),
    };
  }

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Get('transactions/:adminId')
  @ApiOperation({ summary: 'View all transactions for an admin' })
  getTransactions(
    @Param('adminId', ParseMongoObjectIdPipe) adminId: string,
    @Query() query: GetTransactionsQueryDto,
  ) {
    return this.creditsService.getAllTransactions(adminId, query.page, query.limit);
  }

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Get('admins')
  @ApiOperation({ summary: 'List all admins with subscription and credit status' })
  listAdmins() {
    return this.subscriptionService.listAdminsOverview();
  }

  @AllowRoles(UserRole.SUPER_ADMIN)
  @Delete('subscriptions/:adminId')
  @ApiOperation({ summary: 'Disable an admin\'s subscription and revoke service access' })
  disableSubscription(
    @Param('adminId', ParseMongoObjectIdPipe) adminId: string,
  ) {
    return this.subscriptionService.disableAdminSubscription(adminId);
  }
}
