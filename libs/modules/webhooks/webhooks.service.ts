import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CallHistoryService } from '@/libs/modules/call-history/call-history.service';
import { CallEventsService } from '@/libs/modules/call-events/call-events.service';
import { MessagesService } from '@/libs/modules/messages/messages.service';
import { MessagingGateway } from '@/libs/modules/messaging-gateway/messaging.gateway';
import { SseService } from '@/libs/modules/sse/sse.service';
import { IvrConfigService } from '@/libs/modules/ivr/ivr-config.service';
import { CallControlService } from '@/libs/modules/telnyx/call-control.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { RedisService } from '@/libs/common/modules/redis/redis.service';
import { CallStatus } from '@/libs/common/enums/call-status.enum';
import { CallDirection } from '@/libs/common/enums/call-direction.enum';
import { MessageStatus } from '@/libs/common/enums/message-status.enum';
import { PhoneNumber } from '@/libs/schemas/phone-number.schema';
import { User } from '@/libs/schemas/user.schema';
import { IvrActionType } from '@/libs/schemas/ivr-config.schema';
import {
  TelnyxWebhookDto,
  TelnyxCallEventType,
  TelnyxCallPayload,
  TelnyxMessageEventType,
} from './dtos/telnyx-webhook.dto';
import { CallRecordingService } from '@/libs/modules/call-recording/call-recording.service';
import { CloudinaryService } from '@/libs/common/modules/cloudinary/cloudinary.service';
import { HttpService } from '@nestjs/axios';
import { CallHistory } from '@/libs/schemas/call-history.schema';
import { NotificationsService } from '@/libs/modules/notifications/notifications.service';
import { NotificationType } from '@/libs/schemas/notification.schema';
import { BillingChargeService } from '@/libs/modules/billing/billing-charge.service';
import { CreditsService } from '@/libs/modules/billing/credits.service';

interface TelnyxMessageParticipant {
  phone_number: string;
  carrier?: string;
  line_type?: string;
}

interface TelnyxMessageRecipient {
  phone_number: string;
  status?: string;
  carrier?: string;
  line_type?: string;
}

interface TelnyxMessagePayload {
  id: string;
  direction: 'inbound' | 'outbound';
  from: TelnyxMessageParticipant;
  to: TelnyxMessageRecipient[];
  text: string;
  type?: string;
  cost?: { amount: string; currency: string };
  received_at?: string;
  sent_at?: string;
  completed_at?: string;
  errors?: Array<{ code: string; title: string; detail?: string }>;
  media?: Array<{ url: string; content_type?: string; size?: number }>;
  parts?: number;
}

interface PhoneNumberCache {
  _id: string;
  userId: string;
  adminId: string;
  number: string;
  recordingEnabled?: boolean;
}

@Injectable()
export class WebhooksService {
  private readonly LOG_CONTEXT = 'WebhooksService';
  private readonly REDIS_PHONE_PREFIX = 'phone:';
  private readonly REDIS_IVR_PREFIX = 'ivr:state:';
  private readonly REDIS_TTL = 3600;
  private readonly REDIS_IVR_TTL = 3600;

  constructor(
    @InjectModel(PhoneNumber.name)
    private readonly phoneNumberModel: Model<PhoneNumber>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    @InjectModel(CallHistory.name)
    private readonly callHistoryModel: Model<CallHistory>,
    private readonly callHistoryService: CallHistoryService,
    private readonly callEventsService: CallEventsService,
    private readonly messagesService: MessagesService,
    private readonly messagingGateway: MessagingGateway,
    private readonly sseService: SseService,
    private readonly ivrConfigService: IvrConfigService,
    private readonly callControlService: CallControlService,
    private readonly callRecordingService: CallRecordingService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly httpService: HttpService,
    private readonly redisService: RedisService,
    private readonly logger: LoggerService,
    private readonly notificationsService: NotificationsService,
    private readonly billingChargeService: BillingChargeService,
    private readonly creditsService: CreditsService,
  ) {}

  async handleTelnyxCallEvent(webhook: TelnyxWebhookDto) {
    const { event_type, id, payload } = webhook.data;

    this.logger.log(
      `Received Telnyx event: ${event_type} (${id})`,
      this.LOG_CONTEXT,
    );

    // Log full webhook payload for debugging
    this.logger.log(
      `Full webhook payload:\n${JSON.stringify(webhook, null, 2)}`,
      this.LOG_CONTEXT,
    );

    try {
      const phoneNumberData = await this.getPhoneNumberData(payload);

      if (!phoneNumberData) {
        this.logger.warn(
          `Phone number not found for event: ${event_type}`,
          this.LOG_CONTEXT,
        );
        return { received: true, event_type, handled: false, error: 'Phone number not found' };
      }

      this.logger.log(
        `Identified phone: ${phoneNumberData.number} (ID: ${phoneNumberData._id}, User: ${phoneNumberData.userId})`,
        this.LOG_CONTEXT,
      );

      await this.callEventsService.createEvent(
        new Types.ObjectId(phoneNumberData._id),
        webhook,
      );

      switch (event_type) {
        case TelnyxCallEventType.CALL_INITIATED:
          return this.handleCallInitiated(payload, phoneNumberData);

        case TelnyxCallEventType.CALL_ANSWERED:
          return this.handleCallAnswered(payload, phoneNumberData);

        case TelnyxCallEventType.CALL_BRIDGED:
          return this.handleCallBridged(payload, phoneNumberData);

        case TelnyxCallEventType.CALL_HANGUP:
          return this.handleCallHangup(payload, phoneNumberData);

        case TelnyxCallEventType.CALL_COST:
          return this.handleCallCost(payload, phoneNumberData);

        case TelnyxCallEventType.CALL_DTMF_RECEIVED:
          return this.handleCallDtmfReceived(payload, phoneNumberData);

        case TelnyxCallEventType.CALL_RECORDING_SAVED:
          return this.handleCallRecordingSaved(payload, phoneNumberData);

        default:
          this.logger.log(
            `Unhandled event type: ${event_type}`,
            this.LOG_CONTEXT,
          );
          return { received: true, event_type, handled: false };
      }
    } catch (error) {
      this.logger.error(
        `Error handling webhook event: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type, handled: false, error: error.message };
    }
  }


  async handleTelnyxMessageEvent(webhook: TelnyxWebhookDto) {
    const { event_type, id } = webhook.data;
    const payload = webhook.data.payload as unknown as TelnyxMessagePayload;

    this.logger.log(
      `Received Telnyx message event: ${event_type} (${id})`,
      this.LOG_CONTEXT,
    );

    if (!payload || !payload.id) {
      this.logger.warn(
        `Message webhook has no payload or message ID, skipping`,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type, handled: false, error: 'Invalid payload' };
    }

    try {
      switch (event_type) {
        case TelnyxMessageEventType.MESSAGE_RECEIVED:
          return this.handleMessageReceived(payload, id);

        case TelnyxMessageEventType.MESSAGE_SENT:
        case TelnyxMessageEventType.MESSAGE_FINALIZED:
          return this.handleMessageFinalized(payload, id);

        default:
          this.logger.log(
            `Unhandled message event type: ${event_type}`,
            this.LOG_CONTEXT,
          );
          return { received: true, event_type, handled: false };
      }
    } catch (error) {
      this.logger.error(
        `Error handling message webhook event ${event_type} (${id}): ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type, handled: false, error: error.message };
    }
  }

  private async handleMessageReceived(
    payload: TelnyxMessagePayload,
    eventId: string,
  ) {
    if (!payload.to || payload.to.length === 0) {
      this.logger.warn(
        `message.received (${eventId}): no 'to' recipients in payload`,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type: TelnyxMessageEventType.MESSAGE_RECEIVED, handled: false, error: 'No recipients' };
    }

    const ourNumber = payload.to[0].phone_number;
    const externalNumber = payload.from?.phone_number;

    if (!ourNumber || !externalNumber) {
      this.logger.warn(
        `message.received (${eventId}): missing phone numbers in payload`,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type: TelnyxMessageEventType.MESSAGE_RECEIVED, handled: false, error: 'Missing phone numbers' };
    }

    const phoneNumberData = await this.getMessagePhoneNumberData(ourNumber);

    if (!phoneNumberData) {
      this.logger.warn(
        `message.received (${eventId}): phone number ${ourNumber} not found in system`,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type: TelnyxMessageEventType.MESSAGE_RECEIVED, handled: false, error: 'Phone number not registered' };
    }

    this.logger.log(
      `message.received: inbound from ${externalNumber} to ${ourNumber} (userId: ${phoneNumberData.userId})`,
      this.LOG_CONTEXT,
    );

    const isEnabled = await this.creditsService.isServiceEnabled(
      phoneNumberData.adminId.toString(),
    );
    if (!isEnabled) {
      this.logger.warn(
        `Service disabled for admin ${phoneNumberData.adminId}. Inbound message not delivered.`,
        this.LOG_CONTEXT,
      );
      return {
        received: true,
        event_type: TelnyxMessageEventType.MESSAGE_RECEIVED,
        handled: false,
        error: 'Service disabled - message not processed',
      };
    }

    const mediaUrls = Array.isArray(payload.media) ? payload.media.map((m: any) => m.url).filter(Boolean) : [];

    const result = await this.messagesService.createInboundMessage({
      telnyxMessageId: payload.id,
      phoneNumberId: new Types.ObjectId(phoneNumberData._id),
      userId: null,
      adminId: new Types.ObjectId(phoneNumberData.adminId),
      externalNumber,
      from: externalNumber,
      to: ourNumber,
      text: payload.text || '',
      type: mediaUrls.length > 0 ? 'MMS' : (payload.type || 'SMS'),
      cost: payload.cost?.amount,
      mediaUrls,
      receivedAt: payload.received_at ? new Date(payload.received_at) : new Date(),
    });

    try {
      await this.billingChargeService.chargeForMessage({
        adminId: phoneNumberData.adminId.toString(),
        direction: 'inbound',
        messageId: payload.id,
        phoneNumber: ourNumber,
      });
    } catch (billingError: any) {
      this.logger.error(
        `Billing charge failed for inbound message ${payload.id}: ${billingError.message}`,
        billingError.stack,
        this.LOG_CONTEXT,
      );
    }

    return {
      received: true,
      event_type: TelnyxMessageEventType.MESSAGE_RECEIVED,
      handled: true,
      isNew: result.isNew,
    };
  }

  private async handleMessageFinalized(
    payload: TelnyxMessagePayload,
    eventId: string,
  ) {
    if (payload.direction === 'inbound') {
      this.logger.log(
        `message.finalized (${eventId}): inbound finalization skipped (already handled by message.received)`,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type: TelnyxMessageEventType.MESSAGE_FINALIZED, handled: true, skipped: true };
    }

    if (!payload.to || payload.to.length === 0) {
      this.logger.warn(
        `message.finalized (${eventId}): no recipients in payload`,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type: TelnyxMessageEventType.MESSAGE_FINALIZED, handled: false, error: 'No recipients' };
    }

    const recipientStatus = payload.to[0].status;
    const hasErrors = payload.errors && payload.errors.length > 0;

    let status: MessageStatus;
    if (hasErrors || recipientStatus === 'failed' || recipientStatus === 'delivery_failed') {
      status = MessageStatus.FAILED;
    } else if (recipientStatus === 'delivered') {
      status = MessageStatus.DELIVERED;
    } else {
      status = MessageStatus.SENT;
    }

    const errorCode = hasErrors ? payload.errors[0].code : undefined;
    const errorMessage = hasErrors ? payload.errors[0].title : undefined;

    this.logger.log(
      `message.finalized (${eventId}): outbound telnyxMessageId=${payload.id}, status=${status}`,
      this.LOG_CONTEXT,
    );

    const updated = await this.messagesService.updateOutboundMessageStatus(
      payload.id,
      status,
      payload.cost?.amount,
      errorCode,
      errorMessage,
    );

    if (!updated) {
      this.logger.warn(
        `message.finalized (${eventId}): no outbound message found with telnyxMessageId=${payload.id}`,
        this.LOG_CONTEXT,
      );
      return {
        received: true,
        event_type: TelnyxMessageEventType.MESSAGE_FINALIZED,
        handled: false,
        error: 'Message record not found',
      };
    }

    return {
      received: true,
      event_type: TelnyxMessageEventType.MESSAGE_FINALIZED,
      handled: true,
      status,
    };
  }

  private async getMessagePhoneNumberData(
    number: string,
  ): Promise<PhoneNumberCache | null> {
    const cacheKey = `${this.REDIS_PHONE_PREFIX}${number}`;

    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(
        `Redis get error for message phone lookup: ${error.message}`,
        this.LOG_CONTEXT,
      );
    }

    const phoneNumber = await this.phoneNumberModel
      .findOne({ number })
      .lean()
      .exec();

    if (!phoneNumber) {
      return null;
    }

    const user = await this.userModel
      .findOne({ phoneNumber: phoneNumber._id })
      .lean()
      .exec();

    const cacheData: PhoneNumberCache = {
      _id: phoneNumber._id.toString(),
      userId: user?._id.toString() || phoneNumber.adminId.toString(),
      adminId: phoneNumber.adminId.toString(),
      number: phoneNumber.number,
      recordingEnabled: phoneNumber.recordingEnabled || false,
    };

    try {
      await this.redisService.set(
        cacheKey,
        JSON.stringify(cacheData),
        this.REDIS_TTL,
      );
    } catch (error) {
      this.logger.warn(
        `Redis set error for message phone cache: ${error.message}`,
        this.LOG_CONTEXT,
      );
    }

    return cacheData;
  }

  private async getPhoneNumberData(
    payload: TelnyxCallPayload,
  ): Promise<PhoneNumberCache | null> {
    // For events without 'direction' field (call.answered, call.hangup, etc.),
    // look up the phone number using the callLegId from previous call_events
    if (!payload.direction && payload.call_leg_id) {
      const previousEvent = await this.callEventsService.findByCallLegId(
        payload.call_leg_id,
      );

      if (previousEvent?.phoneNumberId) {
        // Look up cached data by phoneNumberId
        const phoneNumber = await this.phoneNumberModel
          .findById(previousEvent.phoneNumberId)
          .lean()
          .exec();

        if (phoneNumber) {
          const user = await this.userModel
            .findOne({ phoneNumber: phoneNumber._id })
            .lean()
            .exec();

          return {
            _id: phoneNumber._id.toString(),
            userId: user?._id.toString() || phoneNumber.adminId.toString(),
            adminId: phoneNumber.adminId.toString(),
            number: phoneNumber.number,
            recordingEnabled: phoneNumber.recordingEnabled || false,
          };
        }
      }
    }

    // For events with 'direction' field (call.initiated), use the original logic
    const targetNumber = payload.direction === 'incoming' ? payload.to : payload.from;

    if (!targetNumber) {
      return null;
    }

    const cacheKey = `${this.REDIS_PHONE_PREFIX}${targetNumber}`;

    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(
        `Redis get error: ${error.message}`,
        this.LOG_CONTEXT,
      );
    }

    const phoneNumber = await this.phoneNumberModel
      .findOne({ number: targetNumber })
      .lean()
      .exec();

    if (!phoneNumber) {
      return null;
    }

    const user = await this.userModel
      .findOne({ phoneNumber: phoneNumber._id })
      .lean()
      .exec();

    const cacheData: PhoneNumberCache = {
      _id: phoneNumber._id.toString(),
      userId: user?._id.toString() || phoneNumber.adminId.toString(),
      adminId: phoneNumber.adminId.toString(),
      number: phoneNumber.number,
      recordingEnabled: phoneNumber.recordingEnabled || false,
    };

    try {
      await this.redisService.set(
        cacheKey,
        JSON.stringify(cacheData),
        this.REDIS_TTL,
      );
    } catch (error) {
      this.logger.warn(
        `Redis set error: ${error.message}`,
        this.LOG_CONTEXT,
      );
    }

    return cacheData;
  }

  private getContactedNumber(payload: TelnyxCallPayload): string {
    return payload.direction === 'incoming' ? payload.from : payload.to;
  }

  private async handleCallInitiated(
    payload: TelnyxCallPayload,
    phoneNumberData: PhoneNumberCache,
  ) {
    this.logger.log(
      `Call initiated: ${payload.from} -> ${payload.to} (direction: ${payload.direction})`,
      this.LOG_CONTEXT,
    );

    const isEnabled = await this.creditsService.isServiceEnabled(
      phoneNumberData.adminId.toString(),
    );
    if (!isEnabled) {
      this.logger.warn(
        `Service disabled for admin ${phoneNumberData.adminId}. Rejecting call.`,
        this.LOG_CONTEXT,
      );
      if (payload.call_control_id) {
        try {
          await this.callControlService.hangupCall(payload.call_control_id);
        } catch (e: any) {
          this.logger.error(`Failed to hangup rejected call: ${e.message}`, e.stack, this.LOG_CONTEXT);
        }
      }
      return {
        received: true,
        event_type: TelnyxCallEventType.CALL_INITIATED,
        handled: false,
        error: 'Service disabled - insufficient credits',
      };
    }

    const contactedNumber = this.getContactedNumber(payload);
    const direction = payload.direction === 'incoming'
      ? CallDirection.INBOUND
      : CallDirection.OUTBOUND;

    const phoneNumberId = new Types.ObjectId(phoneNumberData._id);

    const callHistoryRecord = await this.callHistoryService.findOrCreate(
      payload.call_session_id,
      phoneNumberId,
      {
        callSessionId: payload.call_session_id,
        userId: direction === CallDirection.INBOUND
          ? null
          : new Types.ObjectId(phoneNumberData.userId),
        adminId: new Types.ObjectId(phoneNumberData.adminId),
        phoneNumberId,
        contactedNumber,
        direction,
        status: CallStatus.INITIATED,
        startTime: payload.start_time ? new Date(payload.start_time) : new Date(),
        duration: 0,
      },
    );

    if (payload.direction === 'incoming' && payload.call_control_id) {
      await this.tryStartIvr(payload.call_control_id, phoneNumberId);
    }

    if (direction === CallDirection.INBOUND) {
      await this.sseService.sendToPhoneNumber(phoneNumberData._id, 'call:incoming', {
        callHistoryId: (callHistoryRecord as any)._id?.toString(),
        callSessionId: payload.call_session_id,
        contactedNumber,
      });
    }

    await this.sseService.sendToPhoneNumber(phoneNumberData._id, 'call:history-updated');

    return {
      received: true,
      event_type: TelnyxCallEventType.CALL_INITIATED,
      handled: true,
    };
  }

  private async tryStartIvr(callControlId: string, phoneNumberId: Types.ObjectId) {
    try {
      const ivrConfig = await this.ivrConfigService.findByPhoneNumberId(phoneNumberId);

      if (!ivrConfig || !ivrConfig.enabled) {
        return;
      }

      this.logger.log(
        `IVR enabled for phone ${phoneNumberId}, answering and playing greeting`,
        this.LOG_CONTEXT,
      );

      await this.callControlService.answerCall(callControlId);

      await this.callControlService.speakText(
        callControlId,
        ivrConfig.greetingText,
        {
          voice: ivrConfig.greetingVoice,
          language: ivrConfig.greetingLanguage,
        },
      );

      await this.setIvrState(callControlId, {
        enabled: true,
        retryCount: 0,
        configId: (ivrConfig as any)._id.toString(),
      });

      this.logger.log(
        `IVR session started for call ${callControlId}`,
        this.LOG_CONTEXT,
      );
    } catch (error) {
      this.logger.error(
        `Failed to start IVR for call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
    }
  }

  private async handleCallAnswered(
    payload: TelnyxCallPayload,
    phoneNumberData: PhoneNumberCache,
  ) {
    this.logger.log(
      `Call answered: ${payload.call_control_id}`,
      this.LOG_CONTEXT,
    );

    if (payload.call_session_id) {
      await this.callHistoryService.updateByCallSessionIdAndPhoneNumber(
        payload.call_session_id,
        new Types.ObjectId(phoneNumberData._id),
        {
          status: CallStatus.ANSWERED,
        },
      );
    }

    return {
      received: true,
      event_type: TelnyxCallEventType.CALL_ANSWERED,
      handled: true,
    };
  }

  private async handleCallRecordingSaved(
    payload: TelnyxCallPayload,
    phoneNumberData: PhoneNumberCache,
  ) {
    this.logger.log(
      `Call recording saved: ${payload.call_session_id}`,
      this.LOG_CONTEXT,
    );

    const recordingUrl = payload.recording_urls?.mp3 || payload.recording_urls?.wav;
    if (!recordingUrl) {
      this.logger.error(
        'No recording URL found in webhook payload',
        undefined,
        this.LOG_CONTEXT,
      );
      return { received: true, event_type: TelnyxCallEventType.CALL_RECORDING_SAVED, handled: false };
    }

    // Find the pending recording for this call session
    const pendingRecording = payload.call_session_id
      ? await this.callRecordingService.findByCallSessionIdRaw(payload.call_session_id)
      : null;

    try {
      // Download audio from Telnyx
      const response = await this.httpService.axiosRef.get(recordingUrl, {
        responseType: 'arraybuffer',
      });
      const audioBuffer = Buffer.from(response.data);

      // Upload to Cloudinary
      const uploadResult = await this.cloudinaryService.uploadAudio(
        audioBuffer,
        'call-recordings',
      );

      if (pendingRecording) {
        // Update existing pending recording
        const savedRecording = await this.callRecordingService.markSaved(
          pendingRecording._id,
          uploadResult.secure_url,
          uploadResult.public_id,
          uploadResult.duration || 0,
          audioBuffer.length,
        );

        // Update call history with recording reference
        if (payload.call_session_id) {
          await this.callHistoryModel.updateMany(
            {
              callSessionId: payload.call_session_id,
              phoneNumberId: new Types.ObjectId(phoneNumberData._id),
            },
            {
              recordingId: savedRecording._id,
              hasRecording: true,
            },
          );
        }
      } else {
        // Create a new recording document if no pending one found
        const newRecording = await this.callRecordingService.createPending({
          callSessionId: payload.call_session_id || '',
          userId: new Types.ObjectId(phoneNumberData.userId),
          adminId: new Types.ObjectId(phoneNumberData.adminId),
          phoneNumberId: new Types.ObjectId(phoneNumberData._id),
        });

        const savedRecording = await this.callRecordingService.markSaved(
          newRecording._id,
          uploadResult.secure_url,
          uploadResult.public_id,
          uploadResult.duration || 0,
          audioBuffer.length,
        );

        if (payload.call_session_id) {
          await this.callHistoryModel.updateMany(
            {
              callSessionId: payload.call_session_id,
              phoneNumberId: new Types.ObjectId(phoneNumberData._id),
            },
            {
              recordingId: savedRecording._id,
              hasRecording: true,
            },
          );
        }
      }

      this.logger.log(
        `Recording uploaded to Cloudinary for session ${payload.call_session_id}`,
        this.LOG_CONTEXT,
      );

      return {
        received: true,
        event_type: TelnyxCallEventType.CALL_RECORDING_SAVED,
        handled: true,
      };
    } catch (error) {
      this.logger.error(
        `Failed to process recording for session ${payload.call_session_id}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );

      // Mark recording as failed if we have a pending one
      if (pendingRecording) {
        await this.callRecordingService.markFailed(pendingRecording._id);
      }

      return {
        received: true,
        event_type: TelnyxCallEventType.CALL_RECORDING_SAVED,
        handled: false,
        error: error.message,
      };
    }
  }

  private async handleCallBridged(
    payload: TelnyxCallPayload,
    phoneNumberData: PhoneNumberCache,
  ) {
    this.logger.log(
      `Call bridged: ${payload.call_control_id}`,
      this.LOG_CONTEXT,
    );

    // Start recording after bridge is established, with delay to let media path stabilize
    if (phoneNumberData.recordingEnabled && payload.call_control_id && payload.call_session_id) {
      const callControlId = payload.call_control_id;
      const callSessionId = payload.call_session_id;
      const recordingKey = `recording:started:${callSessionId}`;

      // Fire asynchronously with delay — don't block the webhook response
      this.redisService.get(recordingKey).then(async (alreadyStarted) => {
        if (alreadyStarted) return;
        await this.redisService.set(recordingKey, '1', this.REDIS_TTL);

        // Wait 3s for the media path to fully stabilize before forking for recording
        await new Promise((resolve) => setTimeout(resolve, 3000));

        try {
          await this.callControlService.startRecording(callControlId);

          await this.callRecordingService.createPending({
            callSessionId,
            userId: new Types.ObjectId(phoneNumberData.userId),
            adminId: new Types.ObjectId(phoneNumberData.adminId),
            phoneNumberId: new Types.ObjectId(phoneNumberData._id),
          });

          this.logger.log(
            `Recording started for call ${callControlId}`,
            this.LOG_CONTEXT,
          );
        } catch (error) {
          this.logger.error(
            `Failed to start recording for call ${callControlId}: ${error.message}`,
            error.stack,
            this.LOG_CONTEXT,
          );
        }
      }).catch((error) => {
        this.logger.error(
          `Failed to check recording state for call ${callControlId}: ${error.message}`,
          error.stack,
          this.LOG_CONTEXT,
        );
      });
    }

    return {
      received: true,
      event_type: TelnyxCallEventType.CALL_BRIDGED,
      handled: true,
    };
  }

  private async handleCallHangup(
    payload: TelnyxCallPayload,
    phoneNumberData: PhoneNumberCache,
  ) {
    this.logger.log(
      `Call hangup: ${payload.call_control_id}, cause: ${payload.hangup_cause}`,
      this.LOG_CONTEXT,
    );

    const status = this.mapHangupCauseToStatus(
      payload.hangup_cause,
      payload.sip_hangup_cause,
    );

    const endTime = payload.end_time ? new Date(payload.end_time) : new Date();
    let callDuration = 0;

    if (payload.call_session_id) {
      const existingCall = await this.callHistoryService.findByCallSessionIdAndPhoneNumber(
        payload.call_session_id,
        new Types.ObjectId(phoneNumberData._id),
      );

      const startTime = existingCall?.startTime
        ? existingCall.startTime
        : payload.start_time
          ? new Date(payload.start_time)
          : null;

      callDuration = startTime && endTime
        ? Math.floor((endTime.getTime() - startTime.getTime()) / 1000)
        : 0;

      await this.callHistoryService.updateByCallSessionIdAndPhoneNumber(
        payload.call_session_id,
        new Types.ObjectId(phoneNumberData._id),
        {
          status,
          endTime,
          duration: callDuration,
          hangupCause: payload.hangup_cause,
          callQualityStats: payload.call_quality_stats,
        },
      );
    }

    if (payload.call_control_id) {
      await this.clearIvrState(payload.call_control_id);
    }

    try {
      const callLegId = payload.call_leg_id || payload.call_session_id;
      const direction = payload.direction === 'incoming'
        ? CallDirection.INBOUND
        : CallDirection.OUTBOUND;

      if (callLegId) {
        await this.billingChargeService.chargeForCall({
          adminId: phoneNumberData.adminId.toString(),
          callLegId,
          callSessionId: payload.call_session_id || callLegId,
          direction,
          durationSeconds: callDuration,
          phoneNumber: phoneNumberData.number,
        });

        if (phoneNumberData.recordingEnabled && callDuration > 0) {
          await this.billingChargeService.chargeForRecording({
            adminId: phoneNumberData.adminId.toString(),
            callLegId,
            durationSeconds: callDuration,
          });
        }
      }
    } catch (billingError: any) {
      this.logger.error(
        `Billing charge failed for call ${payload.call_session_id}: ${billingError.message}`,
        billingError.stack,
        this.LOG_CONTEXT,
      );
    }

    await this.sseService.sendToPhoneNumber(phoneNumberData._id, 'call:history-updated');

    if (status === CallStatus.MISSED) {
      const contactedNumber = this.getContactedNumber(payload);
      this.notificationsService
        .create({
          userId: phoneNumberData.userId,
          adminId: phoneNumberData.adminId,
          type: NotificationType.MISSED_CALL,
          title: `Missed call from ${contactedNumber}`,
          body: '',
          data: { callSessionId: payload.call_session_id, from: contactedNumber },
        })
        .catch((err) => {
          this.logger.warn(`Failed to create missed call notification: ${err.message}`, this.LOG_CONTEXT);
        });
    }

    return {
      received: true,
      event_type: TelnyxCallEventType.CALL_HANGUP,
      handled: true,
    };
  }

  private async handleCallCost(
    payload: TelnyxCallPayload,
    phoneNumberData: PhoneNumberCache,
  ) {
    this.logger.log(
      `Call cost: ${payload.call_control_id}, cost: ${payload.total_cost}`,
      this.LOG_CONTEXT,
    );

    if (payload.call_session_id) {
      await this.callHistoryService.updateByCallSessionIdAndPhoneNumber(
        payload.call_session_id,
        new Types.ObjectId(phoneNumberData._id),
        {
          billedDurationSecs: payload.billed_duration_secs,
          totalCost: payload.total_cost,
        },
      );
    }

    return {
      received: true,
      event_type: TelnyxCallEventType.CALL_COST,
      handled: true,
    };
  }

  private async handleCallDtmfReceived(
    payload: TelnyxCallPayload,
    phoneNumberData: PhoneNumberCache,
  ) {
    const digit = payload.digit;
    const callControlId = payload.call_control_id;

    this.logger.log(
      `DTMF received: digit="${digit}" on call ${callControlId}`,
      this.LOG_CONTEXT,
    );

    const ivrStateKey = `${this.REDIS_IVR_PREFIX}${callControlId}`;
    let ivrState: { enabled: boolean; retryCount: number; configId: string } | null = null;

    try {
      const cached = await this.redisService.get(ivrStateKey);
      if (cached) {
        ivrState = JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(
        `Redis get error for IVR state: ${error.message}`,
        this.LOG_CONTEXT,
      );
    }

    if (!ivrState || !ivrState.enabled) {
      this.logger.log(
        `No active IVR session for call ${callControlId}, skipping DTMF`,
        this.LOG_CONTEXT,
      );
      return {
        received: true,
        event_type: TelnyxCallEventType.CALL_DTMF_RECEIVED,
        handled: false,
        digit,
      };
    }

    const ivrConfig = await this.ivrConfigService.findById(
      new Types.ObjectId(ivrState.configId),
    );

    if (!ivrConfig || !ivrConfig.enabled) {
      this.logger.warn(
        `IVR config ${ivrState.configId} not found or disabled`,
        this.LOG_CONTEXT,
      );
      await this.clearIvrState(callControlId);
      return {
        received: true,
        event_type: TelnyxCallEventType.CALL_DTMF_RECEIVED,
        handled: false,
        digit,
      };
    }

    const matchedOption = ivrConfig.options.find((o) => o.digit === digit);

    if (matchedOption) {
      this.logger.log(
        `IVR matched digit "${digit}" -> action: ${matchedOption.action} (${matchedOption.label})`,
        this.LOG_CONTEXT,
      );

      ivrState.retryCount = 0;
      await this.setIvrState(callControlId, ivrState);

      await this.executeIvrAction(
        callControlId,
        matchedOption.action,
        matchedOption,
        ivrConfig,
        phoneNumberData,
      );

      return {
        received: true,
        event_type: TelnyxCallEventType.CALL_DTMF_RECEIVED,
        handled: true,
        digit,
        action: matchedOption.action,
        label: matchedOption.label,
      };
    }

    ivrState.retryCount = (ivrState.retryCount || 0) + 1;
    this.logger.log(
      `IVR invalid digit "${digit}", retry ${ivrState.retryCount}/${ivrConfig.maxRetries}`,
      this.LOG_CONTEXT,
    );

    if (ivrState.retryCount >= ivrConfig.maxRetries) {
      this.logger.log(
        `IVR max retries exceeded for call ${callControlId}, executing fallback: ${ivrConfig.fallbackAction}`,
        this.LOG_CONTEXT,
      );

      await this.executeIvrAction(
        callControlId,
        ivrConfig.fallbackAction,
        { transferTo: ivrConfig.fallbackTransferTo },
        ivrConfig,
        phoneNumberData,
      );

      await this.clearIvrState(callControlId);

      return {
        received: true,
        event_type: TelnyxCallEventType.CALL_DTMF_RECEIVED,
        handled: true,
        digit,
        action: 'fallback',
        fallbackAction: ivrConfig.fallbackAction,
      };
    }

    await this.setIvrState(callControlId, ivrState);

    try {
      await this.callControlService.speakText(
        callControlId,
        `${ivrConfig.invalidInputText} ${ivrConfig.greetingText}`,
        {
          voice: ivrConfig.greetingVoice,
          language: ivrConfig.greetingLanguage,
        },
      );
    } catch (error) {
      this.logger.error(
        `Failed to speak invalid input message on call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
    }

    return {
      received: true,
      event_type: TelnyxCallEventType.CALL_DTMF_RECEIVED,
      handled: true,
      digit,
      action: 'invalid_retry',
      retryCount: ivrState.retryCount,
    };
  }

  private async executeIvrAction(
    callControlId: string,
    action: string,
    option: { transferTo?: string; speakText?: string },
    ivrConfig: any,
    phoneNumberData: PhoneNumberCache,
  ) {
    try {
      switch (action) {
        case IvrActionType.TRANSFER:
          if (!option.transferTo) {
            this.logger.warn(
              `IVR TRANSFER action has no transferTo number for call ${callControlId}`,
              this.LOG_CONTEXT,
            );
            await this.callControlService.speakText(
              callControlId,
              'Sorry, we are unable to complete the transfer at this time.',
              { voice: ivrConfig.greetingVoice, language: ivrConfig.greetingLanguage },
            );
            return;
          }
          await this.callControlService.transferCall(
            callControlId,
            option.transferTo,
            { from: phoneNumberData.number },
          );
          await this.clearIvrState(callControlId);
          break;

        case IvrActionType.HANGUP:
          await this.callControlService.hangupCall(callControlId);
          await this.clearIvrState(callControlId);
          break;

        case IvrActionType.SPEAK:
          if (option.speakText) {
            await this.callControlService.speakText(
              callControlId,
              `${option.speakText} ${ivrConfig.greetingText}`,
              { voice: ivrConfig.greetingVoice, language: ivrConfig.greetingLanguage },
            );
          }
          break;

        case IvrActionType.VOICEMAIL:
          this.logger.warn(
            `IVR VOICEMAIL action not yet implemented for call ${callControlId}`,
            this.LOG_CONTEXT,
          );
          await this.callControlService.speakText(
            callControlId,
            `Voicemail is not available at this time. ${ivrConfig.greetingText}`,
            { voice: ivrConfig.greetingVoice, language: ivrConfig.greetingLanguage },
          );
          break;

        default:
          this.logger.warn(
            `Unknown IVR action: ${action} for call ${callControlId}`,
            this.LOG_CONTEXT,
          );
      }
    } catch (error) {
      this.logger.error(
        `Failed to execute IVR action ${action} on call ${callControlId}: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
    }
  }

  private async setIvrState(
    callControlId: string,
    state: { enabled: boolean; retryCount: number; configId: string },
  ) {
    try {
      await this.redisService.set(
        `${this.REDIS_IVR_PREFIX}${callControlId}`,
        JSON.stringify(state),
        this.REDIS_IVR_TTL,
      );
    } catch (error) {
      this.logger.warn(
        `Redis set error for IVR state: ${error.message}`,
        this.LOG_CONTEXT,
      );
    }
  }

  private async clearIvrState(callControlId: string) {
    try {
      await this.redisService.del(`${this.REDIS_IVR_PREFIX}${callControlId}`);
    } catch (error) {
      this.logger.warn(
        `Redis del error for IVR state: ${error.message}`,
        this.LOG_CONTEXT,
      );
    }
  }

  private mapHangupCauseToStatus(
    hangupCause?: string,
    sipHangupCause?: string,
  ): CallStatus {
    if (hangupCause === 'normal_clearing' || sipHangupCause === '200') {
      return CallStatus.COMPLETED;
    }

    switch (hangupCause) {
      case 'originator_cancel':
        return CallStatus.CANCELLED;
      case 'no_answer':
      case 'no_user_response':
        return CallStatus.MISSED;
      case 'busy':
      case 'user_busy':
        return CallStatus.BUSY;
      case 'call_rejected':
        return CallStatus.REJECTED;
      case 'unallocated_number':
      case 'invalid_number_format':
        return CallStatus.FAILED;
      default:
        return CallStatus.FAILED;
    }
  }
}
