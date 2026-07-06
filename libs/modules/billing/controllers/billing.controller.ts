import {
  Body,
  Controller,
  Delete,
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
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { RBACGuard } from '@/libs/modules/auth/guards/rbac.guard';
import { AllowRoles } from '@/libs/modules/auth/decorators/allow-roles.decorator';
import { SubscriptionService } from '../subscription.service';
import { CreditsService } from '../credits.service';
import { TopupService } from '../topup.service';
import { PaymentMethodService } from '../payment-method.service';
import { SubscribeDto } from '../dtos/subscribe.dto';
import { TopupDto } from '../dtos/topup.dto';
import { SavePaymentMethodDto } from '../dtos/save-payment-method.dto';
import { GetTransactionsQueryDto } from '../dtos/get-transactions-query.dto';

@ApiTags('billing')
@Controller('billing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RBACGuard)
export class BillingController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly creditsService: CreditsService,
    private readonly topupService: TopupService,
    private readonly paymentMethodService: PaymentMethodService,
  ) {}

  @AllowRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Get('plans')
  @ApiOperation({ summary: 'List available plans' })
  getPlans() {
    return this.subscriptionService.getAvailablePlans();
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('subscribe')
  @ApiOperation({ summary: 'Create checkout session for plan purchase' })
  subscribe(
    @GetUser() user: RequestUser,
    @Body() data: SubscribeDto,
  ) {
    return this.subscriptionService.createCheckoutSession(user.id, data.planSlug);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get('subscription')
  @ApiOperation({ summary: 'Get current subscription details' })
  getSubscription(@GetUser() user: RequestUser) {
    return this.subscriptionService.getSubscription(user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('subscription/cancel')
  @ApiOperation({ summary: 'Cancel subscription at period end' })
  cancelSubscription(@GetUser() user: RequestUser) {
    return this.subscriptionService.cancelSubscription(user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('subscription/upgrade')
  @ApiOperation({ summary: 'Upgrade current subscription to a new plan' })
  upgradeSubscription(
    @GetUser() user: RequestUser,
    @Body() data: SubscribeDto,
  ) {
    return this.subscriptionService.upgradeSubscription(user.id, data.planSlug);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get('wallet')
  @ApiOperation({ summary: 'Get wallet balance' })
  async getWallet(@GetUser() user: RequestUser) {
    const walletBalance = await this.creditsService.getWalletBalance(user.id);
    return { walletBalance };
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('topup')
  @ApiOperation({ summary: 'Top up wallet' })
  topup(
    @GetUser() user: RequestUser,
    @Body() data: TopupDto,
  ) {
    return this.topupService.createTopup(user.id, data.amount, data.useDefaultCard ?? false);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('wallet/enable')
  @ApiOperation({ summary: 'Enable wallet usage after topup' })
  enableWallet(@GetUser() user: RequestUser) {
    return this.creditsService.enableWalletUsage(user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get('transactions')
  @ApiOperation({ summary: 'Get wallet transaction history' })
  getTransactions(
    @GetUser() user: RequestUser,
    @Query() query: GetTransactionsQueryDto,
  ) {
    return this.creditsService.getWalletTransactions(user.id, query.page, query.limit);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get('payment-methods')
  @ApiOperation({ summary: 'List saved payment methods' })
  getPaymentMethods(@GetUser() user: RequestUser) {
    return this.paymentMethodService.getPaymentMethods(user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('payment-methods')
  @ApiOperation({ summary: 'Create Setup Intent to add a new card' })
  addPaymentMethod(@GetUser() user: RequestUser) {
    return this.paymentMethodService.createSetupIntent(user.id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Post('payment-methods/save')
  @ApiOperation({ summary: 'Save a payment method after Setup Intent confirmation' })
  savePaymentMethod(
    @GetUser() user: RequestUser,
    @Body() data: SavePaymentMethodDto,
  ) {
    return this.paymentMethodService.savePaymentMethod(user.id, data.stripePaymentMethodId);
  }

  @AllowRoles(UserRole.ADMIN)
  @Delete('payment-methods/:id')
  @ApiOperation({ summary: 'Remove a saved card' })
  deletePaymentMethod(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
  ) {
    return this.paymentMethodService.deletePaymentMethod(user.id, id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Patch('payment-methods/:id/default')
  @ApiOperation({ summary: 'Set card as default' })
  setDefaultPaymentMethod(
    @GetUser() user: RequestUser,
    @Param('id', ParseMongoObjectIdPipe) id: string,
  ) {
    return this.paymentMethodService.setDefault(user.id, id);
  }

  @AllowRoles(UserRole.ADMIN)
  @Get('status')
  @ApiOperation({ summary: 'Get service status' })
  getStatus(@GetUser() user: RequestUser) {
    return this.creditsService.getServiceStatus(user.id);
  }
}
