import {
  BadRequestException,
  Controller,
  Headers,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Request } from 'express';
import { StripeService } from '../stripe.service';
import { StripeWebhookHandler } from '../stripe-webhook.handler';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@ApiExcludeController()
@Controller('webhooks/stripe')
export class StripeWebhookController {
  private readonly LOG_CONTEXT = 'StripeWebhookController';

  constructor(
    private readonly stripeService: StripeService,
    private readonly webhookHandler: StripeWebhookHandler,
    private readonly logger: LoggerService,
  ) {}

  @Post()
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!signature) {
      throw new BadRequestException('Missing stripe-signature header');
    }
    if (!req.rawBody) {
      throw new BadRequestException('Missing raw body');
    }

    let event;
    try {
      event = this.stripeService.constructWebhookEvent(req.rawBody, signature);
    } catch (err: any) {
      this.logger.error(
        `Webhook signature verification failed: ${err.message}`,
        err.stack,
        this.LOG_CONTEXT,
      );
      throw new BadRequestException('Webhook signature verification failed');
    }

    try {
      await this.webhookHandler.handleEvent(event);
    } catch (err: any) {
      this.logger.error(
        `Stripe event handler failed for ${event.type}: ${err.message}`,
        err.stack,
        this.LOG_CONTEXT,
      );
    }

    return { received: true };
  }
}
