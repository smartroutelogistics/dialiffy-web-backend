import {
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Telnyx from 'telnyx';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { SearchAvailableNumbersDto } from './dtos/search-numbers.dto';
import { OrderNumberDto } from './dtos/order-number.dto';
import { TelnyxAvailableNumber } from './types/available-number.type';

@Injectable()
export class TelnyxService implements OnModuleInit {
  private client: Telnyx;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {}

  onModuleInit() {
    const apiKey = this.configService.get<string>('telnyx.api_key');
    this.client = new Telnyx({ apiKey });
    this.logger.log('Telnyx client initialized', 'TelnyxService');
  }

  async searchAvailableNumbers(
    dto: SearchAvailableNumbersDto,
  ): Promise<TelnyxAvailableNumber[]> {
    try {
      const filter: Telnyx.AvailablePhoneNumberListParams['filter'] = {
        country_code: dto.countryCode,
        limit: dto.limit || 10,
      };

      if (dto.phoneNumberType) {
        filter.phone_number_type = dto.phoneNumberType;
      }

      if (dto.locality) {
        filter.locality = dto.locality;
      }

      if (dto.administrativeArea) {
        filter.administrative_area = dto.administrativeArea;
      }

      if (dto.contains || dto.startsWith || dto.endsWith) {
        filter.phone_number = {};
        if (dto.contains) filter.phone_number.contains = dto.contains;
        if (dto.startsWith) filter.phone_number.starts_with = dto.startsWith;
        if (dto.endsWith) filter.phone_number.ends_with = dto.endsWith;
      }

      const response = await this.client.availablePhoneNumbers.list({ filter });
      return (response.data || []) as unknown as TelnyxAvailableNumber[];
    } catch (error) {
      this.logger.error(
        `Failed to search available numbers: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to search available phone numbers',
        details: error.message,
      });
    }
  }

  async orderNumbers(dto: OrderNumberDto) {
    try {
      const phoneNumbers = dto.phoneNumbers.map((num) => ({
        phone_number: num,
      }));

      const response = await this.client.numberOrders.create({
        phone_numbers: phoneNumbers,
        ...(dto.connectionId && { connection_id: dto.connectionId }),
        ...(dto.messagingProfileId && {
          messaging_profile_id: dto.messagingProfileId,
        }),
        ...(dto.billingGroupId && { billing_group_id: dto.billingGroupId }),
        ...(dto.customerReference && {
          customer_reference: dto.customerReference,
        }),
      });

      return response.data;
    } catch (error) {
      this.logger.error(
        `Failed to order numbers: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to order phone numbers',
        details: error.message,
      });
    }
  }

  async getNumberOrder(orderId: string) {
    try {
      const response = await this.client.numberOrders.retrieve(orderId);
      return response.data;
    } catch (error) {
      this.logger.error(
        `Failed to get number order: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to retrieve number order',
        details: error.message,
      });
    }
  }

  async listNumberOrders() {
    try {
      const orders = [];
      for await (const order of this.client.numberOrders.list()) {
        orders.push(order);
      }
      return orders;
    } catch (error) {
      this.logger.error(
        `Failed to list number orders: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to list number orders',
        details: error.message,
      });
    }
  }

  async listOwnedNumbers() {
    try {
      const numbers = [];
      for await (const num of this.client.phoneNumbers.list()) {
        numbers.push(num);
      }
      return numbers;
    } catch (error) {
      this.logger.error(
        `Failed to list owned numbers: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to list owned phone numbers',
        details: error.message,
      });
    }
  }

  async getPhoneNumber(phoneNumberId: string) {
    try {
      const response = await this.client.phoneNumbers.retrieve(phoneNumberId);
      return response.data;
    } catch (error) {
      this.logger.error(
        `Failed to get phone number: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to retrieve phone number details',
        details: error.message,
      });
    }
  }

  async deletePhoneNumber(phoneNumberId: string) {
    try {
      const response = await this.client.phoneNumbers.delete(phoneNumberId);
      return response.data;
    } catch (error) {
      this.logger.error(
        `Failed to delete phone number: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to delete phone number',
        details: error.message,
      });
    }
  }

  async createCredentialConnection(params: {
    connectionName: string;
    userName: string;
    password: string;
    webhookEventUrl?: string;
    outboundVoiceProfileId?: string;
  }): Promise<{ id: string; userName: string; password: string }> {
    try {
      const createParams: any = {
        connection_name: params.connectionName,
        user_name: params.userName,
        password: params.password,
        webhook_api_version: '2',
        dtmf_type: 'RFC 2833',
        anchorsite_override: 'Latency',
      };

      if (params.webhookEventUrl) {
        createParams.webhook_event_url = params.webhookEventUrl;
      }

      if (params.outboundVoiceProfileId) {
        createParams.outbound = {
          outbound_voice_profile_id: params.outboundVoiceProfileId,
        };
      }

      const response = await (this.client as any).credentialConnections.create(
        createParams,
      );

      return {
        id: response.data.id,
        userName: response.data.user_name,
        password: response.data.password,
      };
    } catch (error) {
      this.logger.error(
        `Failed to create credential connection: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to create credential connection',
        details: error.message,
      });
    }
  }

  async listMessagingProfiles(): Promise<
    Array<{ id: string; name: string }>
  > {
    try {
      const profiles: Array<{ id: string; name: string }> = [];
      for await (const profile of (
        this.client as any
      ).messagingProfiles.list()) {
        profiles.push({ id: profile.id, name: profile.name });
      }
      return profiles;
    } catch (error) {
      this.logger.error(
        `Failed to list messaging profiles: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to list messaging profiles',
        details: error.message,
      });
    }
  }

  async listOutboundVoiceProfiles(): Promise<
    Array<{ id: string; name: string }>
  > {
    try {
      const profiles: Array<{ id: string; name: string }> = [];
      for await (const profile of (
        this.client as any
      ).outboundVoiceProfiles.list()) {
        profiles.push({ id: profile.id, name: profile.name });
      }
      return profiles;
    } catch (error) {
      this.logger.error(
        `Failed to list outbound voice profiles: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to list outbound voice profiles',
        details: error.message,
      });
    }
  }

  async setCredentialConnectionActive(
    connectionId: string,
    active: boolean,
  ): Promise<void> {
    try {
      await (this.client as any).credentialConnections.update(connectionId, {
        active,
      });
      this.logger.log(
        `Credential connection ${connectionId} set active=${active}`,
        'TelnyxService',
      );
    } catch (error) {
      this.logger.error(
        `Failed to set credential connection ${connectionId} active=${active}: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to update credential connection',
        details: error.message,
      });
    }
  }

  async updatePhoneNumberConnection(
    phoneNumberId: string,
    connectionId: string,
  ): Promise<void> {
    try {
      await this.client.phoneNumbers.update(phoneNumberId, {
        connection_id: connectionId,
      } as any);
    } catch (error) {
      this.logger.error(
        `Failed to update phone number connection: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to update phone number connection',
        details: error.message,
      });
    }
  }

  async updatePhoneNumberMessaging(
    phoneNumberId: string,
    messagingProfileId: string,
  ): Promise<void> {
    try {
      const apiKey = this.configService.get<string>('telnyx.api_key');
      const url = `https://api.telnyx.com/v2/phone_numbers/${encodeURIComponent(phoneNumberId)}/messaging`;
      const response = await fetch(url, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_profile_id: messagingProfileId,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorBody}`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to update phone number messaging: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to update phone number messaging settings',
        details: error.message,
      });
    }
  }

  async sendSms(
    from: string,
    to: string,
    text: string,
    mediaUrls?: string[],
  ): Promise<{ id: string; direction: string; status: string; type: string }> {
    try {
      const payload: any = { from, to, text };
      if (mediaUrls && mediaUrls.length > 0) {
        payload.media_urls = mediaUrls;
      }
      const response = await (this.client as any).messages.send(payload);
      return response.data as {
        id: string;
        direction: string;
        status: string;
        type: string;
      };
    } catch (error) {
      this.logger.error(
        `Failed to send SMS from ${from} to ${to}: ${error.message}`,
        error.stack,
        'TelnyxService',
      );
      throw new InternalServerErrorException({
        message: 'Failed to send SMS',
        details: error.message,
      });
    }
  }
}
