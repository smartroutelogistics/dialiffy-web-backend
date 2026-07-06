import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class BillingConfigService {
  constructor(private readonly configService: ConfigService<TAllConfig>) {}

  get inboundMessageCost(): number {
    return this.configService.getOrThrow('billing.pricing.inbound_message_cost', { infer: true });
  }

  get outboundMessageCost(): number {
    return this.configService.getOrThrow('billing.pricing.outbound_message_cost', { infer: true });
  }

  get inboundCallCostPerMinute(): number {
    return this.configService.getOrThrow('billing.pricing.inbound_call_cost_per_minute', { infer: true });
  }

  get outboundCallCostPerMinute(): number {
    return this.configService.getOrThrow('billing.pricing.outbound_call_cost_per_minute', { infer: true });
  }

  get recordingCostPerMinute(): number {
    return this.configService.getOrThrow('billing.pricing.recording_cost_per_minute', { infer: true });
  }

  get phoneNumberMonthly(): number {
    return this.configService.getOrThrow('billing.pricing.phone_number_monthly', { infer: true });
  }

  get messagingProfileMonthly(): number {
    return this.configService.getOrThrow('billing.pricing.messaging_profile_monthly', { infer: true });
  }

  get lowBalanceWarning(): number {
    return this.configService.getOrThrow('billing.thresholds.low_balance_warning', { infer: true });
  }

  get serviceCutoff(): number {
    return this.configService.getOrThrow('billing.thresholds.service_cutoff', { infer: true });
  }

  get minimumTopupAmount(): number {
    return this.configService.getOrThrow('billing.topup.minimum_amount', { infer: true });
  }

  get perNumberMonthlyCost(): number {
    return this.phoneNumberMonthly + this.messagingProfileMonthly;
  }

  calculatePlanAllocation(planPrice: number, maxPhoneNumbers: number): number {
    return planPrice - (maxPhoneNumbers * this.perNumberMonthlyCost);
  }

  ceilMinutes(durationSeconds: number): number {
    return Math.max(1, Math.ceil(durationSeconds / 60));
  }
}
