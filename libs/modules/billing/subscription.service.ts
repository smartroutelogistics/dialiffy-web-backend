import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Subscription } from '@/libs/schemas/subscription.schema';
import { Plan } from '@/libs/schemas/plan.schema';
import { User } from '@/libs/schemas/user.schema';
import { AdminCredits } from '@/libs/schemas/admin-credits.schema';
import { SubscriptionStatus } from '@/libs/common/enums/subscription-status.enum';
import { BillingMethod } from '@/libs/common/enums/billing-method.enum';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { StripeService } from './stripe.service';
import { CreditsService } from './credits.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class SubscriptionService {
  private readonly LOG_CONTEXT = 'SubscriptionService';

  constructor(
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<Subscription>,
    @InjectModel(Plan.name)
    private readonly planModel: Model<Plan>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    @InjectModel(AdminCredits.name)
    private readonly adminCreditsModel: Model<AdminCredits>,
    private readonly stripeService: StripeService,
    private readonly creditsService: CreditsService,
    private readonly configService: ConfigService<TAllConfig>,
    private readonly logger: LoggerService,
  ) {}

  async getAvailablePlans() {
    return this.planModel.find({
      isActive: true,
      assignedAdminId: { $exists: false },
    });
  }

  async listAdminsOverview() {
    const admins = await this.userModel
      .find({ role: UserRole.ADMIN }, {
        _id: 1,
        firstName: 1,
        lastName: 1,
        email: 1,
        role: 1,
      })
      .sort({ createdAt: -1 })
      .lean();

    const adminIds = admins.map((a) => a._id);

    const [subscriptions, credits] = await Promise.all([
      this.subscriptionModel
        .find({ adminId: { $in: adminIds } })
        .populate('planId')
        .lean(),
      this.adminCreditsModel.find({ adminId: { $in: adminIds } }).lean(),
    ]);

    const subByAdminId = new Map<string, any>();
    subscriptions.forEach((s) => subByAdminId.set(s.adminId.toString(), s));
    const creditsByAdminId = new Map<string, any>();
    credits.forEach((c) => creditsByAdminId.set(c.adminId.toString(), c));

    return admins.map((admin) => {
      const idStr = admin._id.toString();
      const sub = subByAdminId.get(idStr);
      const cred = creditsByAdminId.get(idStr);
      const plan = sub?.planId;

      return {
        _id: idStr,
        firstName: admin.firstName,
        lastName: admin.lastName,
        email: admin.email,
        role: admin.role,
        subscription: sub
          ? {
              _id: sub._id.toString(),
              status: sub.status,
              billingMethod: sub.billingMethod,
              currentPeriodStart: sub.currentPeriodStart,
              currentPeriodEnd: sub.currentPeriodEnd,
              plan: plan
                ? {
                    _id: plan._id.toString(),
                    name: plan.name,
                    slug: plan.slug,
                    price: plan.price?.toString?.() ?? plan.price,
                    maxPhoneNumbers: plan.maxPhoneNumbers,
                    maxUsers: plan.maxUsers,
                  }
                : null,
            }
          : null,
        credits: cred
          ? {
              planCredits: parseFloat(cred.planCredits?.toString?.() ?? '0'),
              walletCredits: parseFloat(cred.walletCredits?.toString?.() ?? '0'),
              activeBucket: cred.activeBucket,
              serviceEnabled: cred.serviceEnabled,
            }
          : null,
      };
    });
  }

  async getSubscription(adminId: string) {
    const subscription = await this.subscriptionModel
      .findOne({ adminId: new Types.ObjectId(adminId) })
      .populate('planId');

    if (!subscription) {
      throw new NotFoundException({ message: 'No active subscription found' });
    }

    return subscription;
  }

  async createCheckoutSession(adminId: string, planSlug: string) {
    const existing = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
      status: { $in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] },
    });

    if (existing) {
      throw new ConflictException({ message: 'You already have an active subscription' });
    }

    const plan = await this.planModel.findOne({ slug: planSlug, isActive: true });
    if (!plan) {
      throw new NotFoundException({ message: 'Plan not found' });
    }

    if (!plan.stripePriceId) {
      throw new BadRequestException({ message: 'This plan cannot be purchased via Stripe' });
    }

    const admin = await this.userModel.findById(adminId);
    if (!admin) {
      throw new NotFoundException({ message: 'Admin not found' });
    }

    let stripeCustomerId: string;
    const existingSub = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
    });

    if (existingSub?.stripeCustomerId) {
      stripeCustomerId = existingSub.stripeCustomerId;
    } else {
      const customer = await this.stripeService.createCustomer(
        admin.email,
        `${admin.firstName} ${admin.lastName}`,
        { adminId },
      );
      stripeCustomerId = customer.id;
    }

    const frontendDomain = this.configService.getOrThrow('app.frontendDomain', { infer: true });

    const session = await this.stripeService.createSubscriptionCheckout({
      customerId: stripeCustomerId,
      priceId: plan.stripePriceId,
      successUrl: `${frontendDomain}/admin/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${frontendDomain}/admin/billing/plans?status=cancelled`,
      metadata: {
        adminId,
        planId: plan._id.toString(),
        purpose: 'plan',
      },
    });

    return { checkoutUrl: session.url, sessionId: session.id };
  }

  async handleSubscriptionCreated(params: {
    adminId: string;
    planId: string;
    stripeSubscriptionId: string;
    stripeCustomerId: string;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
  }) {
    const plan = await this.planModel.findById(params.planId);
    if (!plan) {
      this.logger.error(`Plan not found: ${params.planId}`, '', this.LOG_CONTEXT);
      return;
    }

    await this.subscriptionModel.findOneAndUpdate(
      { adminId: new Types.ObjectId(params.adminId) },
      {
        $set: {
          planId: new Types.ObjectId(params.planId),
          stripeSubscriptionId: params.stripeSubscriptionId,
          stripeCustomerId: params.stripeCustomerId,
          status: SubscriptionStatus.ACTIVE,
          billingMethod: BillingMethod.STRIPE,
          currentPeriodStart: params.currentPeriodStart,
          currentPeriodEnd: params.currentPeriodEnd,
        },
      },
      { upsert: true, new: true },
    );

    const planPrice = parseFloat(plan.price.toString());
    await this.creditsService.allocatePlanCredits(
      params.adminId,
      planPrice,
      plan.maxPhoneNumbers,
    );

    this.logger.log(
      `Subscription created for admin ${params.adminId} on plan ${plan.name}`,
      this.LOG_CONTEXT,
    );
  }

  async handleRenewal(stripeSubscriptionId: string, periodStart: Date, periodEnd: Date) {
    const subscription = await this.subscriptionModel
      .findOne({ stripeSubscriptionId })
      .populate('planId');

    if (!subscription) {
      this.logger.warn(`Subscription not found for renewal: ${stripeSubscriptionId}`, this.LOG_CONTEXT);
      return;
    }

    const plan = subscription.planId as any;
    const planPrice = parseFloat(plan.price.toString());

    subscription.currentPeriodStart = periodStart;
    subscription.currentPeriodEnd = periodEnd;
    subscription.status = SubscriptionStatus.ACTIVE;
    await subscription.save();

    await this.creditsService.resetAndReallocatePlanCredits(
      subscription.adminId.toString(),
      planPrice,
      plan.maxPhoneNumbers,
    );

    this.logger.log(
      `Subscription renewed for admin ${subscription.adminId}`,
      this.LOG_CONTEXT,
    );
  }

  async handlePaymentFailed(stripeSubscriptionId: string) {
    await this.subscriptionModel.updateOne(
      { stripeSubscriptionId },
      { $set: { status: SubscriptionStatus.PAST_DUE } },
    );
  }

  async handleSubscriptionDeleted(stripeSubscriptionId: string) {
    const subscription = await this.subscriptionModel.findOne({ stripeSubscriptionId });
    if (!subscription) return;

    subscription.status = SubscriptionStatus.EXPIRED;
    await subscription.save();

    await this.creditsService.disableService(subscription.adminId.toString());

    this.logger.log(
      `Subscription expired for admin ${subscription.adminId}`,
      this.LOG_CONTEXT,
    );
  }

  async cancelSubscription(adminId: string) {
    const subscription = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
      status: SubscriptionStatus.ACTIVE,
    });

    if (!subscription) {
      throw new NotFoundException({ message: 'No active subscription found' });
    }

    if (subscription.stripeSubscriptionId) {
      await this.stripeService.cancelSubscription(subscription.stripeSubscriptionId);
    }

    return { message: 'Subscription will be cancelled at end of billing period', currentPeriodEnd: subscription.currentPeriodEnd };
  }

  async createManualSubscription(params: {
    adminId: string;
    planId: string;
    periodStart: Date;
    periodEnd: Date;
  }) {
    const plan = await this.planModel.findById(params.planId);
    if (!plan) {
      throw new NotFoundException({ message: 'Plan not found' });
    }

    await this.subscriptionModel.findOneAndUpdate(
      { adminId: new Types.ObjectId(params.adminId) },
      {
        $set: {
          planId: new Types.ObjectId(params.planId),
          status: SubscriptionStatus.ACTIVE,
          billingMethod: BillingMethod.MANUAL,
          currentPeriodStart: params.periodStart,
          currentPeriodEnd: params.periodEnd,
        },
      },
      { upsert: true, new: true },
    );

    const planPrice = parseFloat(plan.price.toString());
    await this.creditsService.allocatePlanCredits(
      params.adminId,
      planPrice,
      plan.maxPhoneNumbers,
    );
  }

  async upgradeSubscription(adminId: string, planSlug: string): Promise<{ message: string }> {
    const subscription = await this.subscriptionModel
      .findOne({
        adminId: new Types.ObjectId(adminId),
        status: { $in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] },
      })
      .populate('planId');

    if (!subscription) {
      throw new NotFoundException({ message: 'No active subscription to upgrade' });
    }

    if (!subscription.stripeSubscriptionId || subscription.billingMethod !== BillingMethod.STRIPE) {
      throw new BadRequestException({ message: 'This subscription cannot be upgraded via Stripe. Contact support.' });
    }

    const plan = await this.planModel.findOne({ slug: planSlug, isActive: true });
    if (!plan || !plan.stripePriceId) {
      throw new NotFoundException({ message: 'Target plan not found' });
    }

    const populatedPlanId = subscription.planId as unknown as { _id?: Types.ObjectId } | Types.ObjectId | string;
    const currentPlanId =
      populatedPlanId && typeof populatedPlanId === 'object' && '_id' in populatedPlanId && populatedPlanId._id
        ? populatedPlanId._id.toString()
        : String(populatedPlanId);

    if (currentPlanId === plan._id.toString()) {
      throw new BadRequestException({ message: 'You are already on this plan' });
    }

    const stripeSub = await this.stripeService.getSubscription(subscription.stripeSubscriptionId);
    const currentItemId = stripeSub.items.data[0].id;

    await this.stripeService.updateSubscriptionPrice(
      subscription.stripeSubscriptionId,
      currentItemId,
      plan.stripePriceId,
    );

    subscription.planId = plan._id as any;
    await subscription.save();

    const planPrice = parseFloat(plan.price.toString());
    await this.creditsService.allocatePlanCredits(adminId, planPrice, plan.maxPhoneNumbers);

    this.logger.log(
      `Subscription upgraded for admin ${adminId} to plan ${plan.name}`,
      this.LOG_CONTEXT,
    );

    return { message: `Successfully upgraded to ${plan.name}` };
  }

  async disableAdminSubscription(adminId: string) {
    const subscription = await this.subscriptionModel.findOne({
      adminId: new Types.ObjectId(adminId),
    });

    if (!subscription) {
      throw new NotFoundException({ message: 'No subscription found for this admin' });
    }

    if (subscription.stripeSubscriptionId && subscription.billingMethod === BillingMethod.STRIPE) {
      try {
        await this.stripeService.cancelSubscription(subscription.stripeSubscriptionId);
      } catch (err) {
        this.logger.error(
          `Failed to cancel Stripe subscription ${subscription.stripeSubscriptionId}: ${(err as Error).message}`,
          this.LOG_CONTEXT,
        );
      }
    }

    subscription.status = SubscriptionStatus.EXPIRED;
    await subscription.save();

    await this.creditsService.disableService(adminId);

    this.logger.log(
      `Subscription disabled by super admin for admin ${adminId}`,
      this.LOG_CONTEXT,
    );

    return { message: 'Subscription disabled and service access revoked' };
  }
}
