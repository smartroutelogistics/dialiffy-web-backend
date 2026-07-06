import { Injectable } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { CreditsService } from './credits.service';
import { StripeService } from './stripe.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import Stripe from 'stripe';

@Injectable()
export class StripeWebhookHandler {
  private readonly LOG_CONTEXT = 'StripeWebhookHandler';

  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly creditsService: CreditsService,
    private readonly stripeService: StripeService,
    private readonly logger: LoggerService,
  ) {}

  async handleEvent(event: Stripe.Event) {
    this.logger.log(
      `Processing Stripe event: ${event.type} (${event.id})`,
      this.LOG_CONTEXT,
    );

    try {
      switch (event.type) {
        case 'checkout.session.completed':
          await this.handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
          break;
        case 'invoice.payment_succeeded':
          await this.handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice);
          break;
        case 'invoice.payment_failed':
          await this.handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
          break;
        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
          break;
        case 'customer.subscription.updated':
          this.logger.log(
            `Subscription updated: ${(event.data.object as Stripe.Subscription).id} - no action (out of scope for v1)`,
            this.LOG_CONTEXT,
          );
          break;
        default:
          this.logger.log(`Unhandled Stripe event: ${event.type}`, this.LOG_CONTEXT);
      }
    } catch (error: any) {
      this.logger.error(
        `Error processing Stripe event ${event.type}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw error;
    }
  }

  private async handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    const purpose = session.metadata?.purpose;
    const adminId = session.metadata?.adminId;

    if (!adminId) {
      this.logger.warn('No adminId in checkout session metadata', this.LOG_CONTEXT);
      return;
    }

    if (purpose === 'topup' || session.mode === 'payment') {
      const amount = parseFloat(session.metadata?.amount || '0');
      if (amount > 0) {
        await this.creditsService.addWalletCredits(adminId, amount, session.payment_intent as string);
        this.logger.log(`Topup processed for admin ${adminId}: $${amount}`, this.LOG_CONTEXT);
      }
    } else if (purpose === 'plan' || session.mode === 'subscription') {
      const planId = session.metadata?.planId;
      const stripeSubscriptionId = session.subscription as string;

      if (!planId || !stripeSubscriptionId) {
        this.logger.warn('Missing planId or subscriptionId in checkout metadata', this.LOG_CONTEXT);
        return;
      }

      const stripeSub = await this.stripeService.getSubscription(stripeSubscriptionId);
      const period = this.extractPeriod(stripeSub);

      await this.subscriptionService.handleSubscriptionCreated({
        adminId,
        planId,
        stripeSubscriptionId,
        stripeCustomerId: session.customer as string,
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
      });
    }
  }

  private async handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
    if (invoice.billing_reason === 'subscription_create') return;

    const subscriptionId = this.extractSubscriptionId(invoice);
    if (!subscriptionId) return;

    const stripeSub = await this.stripeService.getSubscription(subscriptionId);
    const period = this.extractPeriod(stripeSub);

    await this.subscriptionService.handleRenewal(subscriptionId, period.start, period.end);
  }

  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
    const subscriptionId = this.extractSubscriptionId(invoice);
    if (!subscriptionId) return;

    await this.subscriptionService.handlePaymentFailed(subscriptionId);
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    await this.subscriptionService.handleSubscriptionDeleted(subscription.id);
  }

  private extractSubscriptionId(invoice: Stripe.Invoice): string | null {
    const parent = (invoice as any).parent;
    const fromParent = parent?.subscription_details?.subscription;
    const fromTopLevel = (invoice as any).subscription;
    const id = fromParent ?? fromTopLevel;
    if (!id) return null;
    return typeof id === 'string' ? id : id.id;
  }

  private extractPeriod(sub: Stripe.Subscription): { start: Date; end: Date } {
    const item = sub.items?.data?.[0] as any;
    const startSec = item?.current_period_start ?? (sub as any).current_period_start;
    const endSec = item?.current_period_end ?? (sub as any).current_period_end;
    return {
      start: new Date(startSec * 1000),
      end: new Date(endSec * 1000),
    };
  }
}
