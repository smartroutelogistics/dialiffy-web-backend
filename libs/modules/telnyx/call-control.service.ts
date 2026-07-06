import { Injectable, InternalServerErrorException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Telnyx from 'telnyx';
import axios from 'axios';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@Injectable()
export class CallControlService implements OnModuleInit {
  private client: Telnyx;
  private readonly LOG_CONTEXT = 'CallControlService';

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {}

  onModuleInit() {
    const apiKey = this.configService.get<string>('telnyx.api_key');
    this.client = new Telnyx({ apiKey });
    this.logger.log('CallControl client initialized', this.LOG_CONTEXT);
  }

  async answerCall(callControlId: string, clientState?: string) {
    try {
      this.logger.log(`Answering call: ${callControlId}`, this.LOG_CONTEXT);
      const call = new (this.client as any).Call({ call_control_id: callControlId });
      await call.answer({ client_state: clientState });
      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to answer call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw new InternalServerErrorException({
        message: 'Failed to answer call',
        details: error.message,
      });
    }
  }

  async speakText(
    callControlId: string,
    text: string,
    options?: { voice?: string; language?: string; clientState?: string },
  ) {
    try {
      this.logger.log(
        `Speaking text on call ${callControlId}: "${text.substring(0, 50)}..."`,
        this.LOG_CONTEXT,
      );
      const call = new (this.client as any).Call({ call_control_id: callControlId });
      await call.speak({
        payload: text,
        voice: options?.voice || 'female',
        language: options?.language || 'en-US',
        client_state: options?.clientState,
      });
      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to speak on call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw new InternalServerErrorException({
        message: 'Failed to speak on call',
        details: error.message,
      });
    }
  }

  async transferCall(
    callControlId: string,
    to: string,
    options?: { from?: string; clientState?: string },
  ) {
    try {
      this.logger.log(
        `Transferring call ${callControlId} to ${to}`,
        this.LOG_CONTEXT,
      );
      const call = new (this.client as any).Call({ call_control_id: callControlId });
      await call.transfer({
        to,
        ...(options?.from && { from: options.from }),
        client_state: options?.clientState,
      });
      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to transfer call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw new InternalServerErrorException({
        message: 'Failed to transfer call',
        details: error.message,
      });
    }
  }

  async hangupCall(callControlId: string) {
    try {
      this.logger.log(`Hanging up call: ${callControlId}`, this.LOG_CONTEXT);
      const call = new (this.client as any).Call({ call_control_id: callControlId });
      await call.hangup();
      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to hangup call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw new InternalServerErrorException({
        message: 'Failed to hangup call',
        details: error.message,
      });
    }
  }

  async startRecording(
    callControlId: string,
    options?: { format?: string; channels?: string },
  ) {
    try {
      this.logger.log(
        `Starting recording on call ${callControlId}`,
        this.LOG_CONTEXT,
      );
      const apiKey = this.configService.get<string>('telnyx.api_key');
      await axios.post(
        `https://api.telnyx.com/v2/calls/${callControlId}/actions/record_start`,
        {
          format: options?.format || 'mp3',
          channels: options?.channels || 'single',
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
        },
      );
      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to start recording on call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw new InternalServerErrorException({
        message: 'Failed to start recording',
        details: error.message,
      });
    }
  }

  async gatherUsingSpeak(
    callControlId: string,
    text: string,
    options?: {
      voice?: string;
      language?: string;
      minimumDigits?: number;
      maximumDigits?: number;
      timeoutMillis?: number;
      clientState?: string;
    },
  ) {
    try {
      this.logger.log(
        `Gathering DTMF via speak on call ${callControlId}`,
        this.LOG_CONTEXT,
      );
      const call = new (this.client as any).Call({ call_control_id: callControlId });
      await call.gather_using_speak({
        payload: text,
        voice: options?.voice || 'female',
        language: options?.language || 'en-US',
        minimum_digits: options?.minimumDigits || 1,
        maximum_digits: options?.maximumDigits || 1,
        timeout_millis: options?.timeoutMillis || 10000,
        client_state: options?.clientState,
      });
      return { success: true };
    } catch (error) {
      this.logger.error(
        `Failed to gather on call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw new InternalServerErrorException({
        message: 'Failed to gather DTMF input',
        details: error.message,
      });
    }
  }
}
