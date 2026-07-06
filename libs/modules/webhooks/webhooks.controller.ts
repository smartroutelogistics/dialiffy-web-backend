import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { WebhooksService } from './webhooks.service';
import { TelnyxWebhookDto } from './dtos/telnyx-webhook.dto';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly LOG_CONTEXT = 'WebhooksController';

  constructor(
    private readonly webhooksService: WebhooksService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Telnyx Call Event Webhook
   * Receives call events from Telnyx (initiated, answered, hangup, etc.)
   * This endpoint is NOT authenticated - Telnyx sends webhooks directly.
   */
  @Post('telnyx/call')
  @ApiOperation({ summary: 'Telnyx call event webhook' })
  async handleTelnyxCallWebhook(
    @Body() body: TelnyxWebhookDto,
    @Req() req: any,
  ) {
    this.logger.log(
      `Incoming Telnyx webhook: ${body?.data?.event_type}`,
      this.LOG_CONTEXT,
    );

    const result = await this.webhooksService.handleTelnyxCallEvent(body);
    return result;
  }

    @Post('telnyx/message')
  @ApiOperation({ summary: 'Telnyx message event webhook' })
  async handleTelnyxMessageWebhook(
    @Body() body: TelnyxWebhookDto,
    @Req() req: any,
  ) {
    this.logger.log(
      `Incoming Telnyx webhook: ${JSON.stringify(body?.data)}`,
      this.LOG_CONTEXT,
    );

    const result = await this.webhooksService.handleTelnyxMessageEvent(body);
    return result;
  }

  /**
   * Health check for the webhook endpoint
   */
  @Get('telnyx/call')
  @ApiOperation({ summary: 'Webhook health check' })
  healthCheck() {
    return {
      status: 'ok',
      message: 'Telnyx call webhook is active',
      timestamp: new Date().toISOString(),
    };
  }
}
