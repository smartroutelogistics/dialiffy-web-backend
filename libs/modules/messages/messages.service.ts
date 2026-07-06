import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Conversation } from '@/libs/schemas/conversation.schema';
import { Message } from '@/libs/schemas/message.schema';
import { PhoneNumber } from '@/libs/schemas/phone-number.schema';
import { User } from '@/libs/schemas/user.schema';
import { MessageDirection } from '@/libs/common/enums/message-direction.enum';
import { MessageStatus } from '@/libs/common/enums/message-status.enum';
import { TelnyxService } from '@/libs/modules/telnyx/telnyx.service';
import { MessagingGateway } from '@/libs/modules/messaging-gateway/messaging.gateway';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { ContactsService } from '@/libs/modules/contacts/contacts.service';
import { NotificationsService } from '@/libs/modules/notifications/notifications.service';
import { NotificationType } from '@/libs/schemas/notification.schema';
import { CreditsService } from '@/libs/modules/billing/credits.service';
import { BillingChargeService } from '@/libs/modules/billing/billing-charge.service';

export interface ICreateInboundMessage {
  telnyxMessageId: string;
  phoneNumberId: Types.ObjectId;
  userId?: Types.ObjectId | null;
  adminId: Types.ObjectId;
  externalNumber: string;
  from: string;
  to: string;
  text: string;
  type?: string;
  cost?: string;
  mediaUrls?: string[];
  receivedAt?: Date;
}

export interface IPhoneNumberCache {
  _id: string;
  userId: string;
  adminId: string;
  number: string;
}

@Injectable()
export class MessagesService {
  private readonly LOG_CONTEXT = 'MessagesService';

  constructor(
    @InjectModel(Conversation.name)
    private readonly conversationModel: Model<Conversation>,
    @InjectModel(Message.name)
    private readonly messageModel: Model<Message>,
    @InjectModel(PhoneNumber.name)
    private readonly phoneNumberModel: Model<PhoneNumber>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private readonly telnyxService: TelnyxService,
    private readonly messagingGateway: MessagingGateway,
    private readonly logger: LoggerService,
    private readonly contactsService: ContactsService,
    private readonly notificationsService: NotificationsService,
    private readonly creditsService: CreditsService,
    private readonly billingChargeService: BillingChargeService,
  ) {}

  async sendMessage(
    requestUserId: string,
    to: string,
    text: string,
    mediaUrls?: string[],
    fromPhoneNumberId?: string,
  ): Promise<{ conversation: Conversation; message: Message }> {
    const user = await this.userModel
      .findById(requestUserId)
      .select('phoneNumber parentAdmin role')
      .lean()
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    let phoneNumber;
    if (fromPhoneNumberId) {
      phoneNumber = await this.phoneNumberModel
        .findOne({
          _id: new Types.ObjectId(fromPhoneNumberId),
          adminId: new Types.ObjectId(requestUserId),
        })
        .lean()
        .exec();
      if (!phoneNumber) {
        throw new ForbiddenException('You do not own that phone number');
      }
    } else {
      if (!user.phoneNumber) {
        throw new BadRequestException('Select a phone number to send from');
      }
      phoneNumber = await this.phoneNumberModel
        .findById(user.phoneNumber)
        .lean()
        .exec();
      if (!phoneNumber) {
        throw new NotFoundException('Assigned phone number not found');
      }
    }

    const adminId = new Types.ObjectId(phoneNumber.adminId);
    const userId = new Types.ObjectId(requestUserId);
    const phoneNumberId = new Types.ObjectId(phoneNumber._id);

    const isEnabled = await this.creditsService.isServiceEnabled(adminId.toString());
    if (!isEnabled) {
      throw new ForbiddenException({
        message: 'Services are disabled. Please top up your wallet to continue.',
      });
    }

    let telnyxResponse: any;
    try {
      telnyxResponse = await this.telnyxService.sendSms(
        phoneNumber.number,
        to,
        text,
        mediaUrls,
      );
    } catch (error) {
      this.logger.error(
        `Telnyx sendSms failed: ${error.message}`,
        error.stack,
        this.LOG_CONTEXT,
      );
      throw error;
    }

    const conversation = await this.findOrCreateConversation({
      phoneNumberId,
      userId,
      adminId,
      externalNumber: to,
      lastMessageText: text,
      lastMessageDirection: MessageDirection.OUTBOUND,
      lastMessageAt: new Date(),
    });

    const hasMedia = mediaUrls && mediaUrls.length > 0;
    const message = await this.createMessage({
      conversationId: new Types.ObjectId((conversation as any)._id),
      phoneNumberId,
      userId,
      adminId,
      telnyxMessageId: telnyxResponse.id,
      direction: MessageDirection.OUTBOUND,
      from: phoneNumber.number,
      to,
      text,
      status: MessageStatus.QUEUED,
      type: hasMedia ? 'MMS' : (telnyxResponse.type || 'SMS'),
      mediaUrls: mediaUrls || [],
      sentAt: new Date(),
    });

    this.messagingGateway.emitToUser(requestUserId, 'message:new', {
      conversation,
      message,
    });

    try {
      await this.billingChargeService.chargeForMessage({
        adminId: adminId.toString(),
        direction: 'outbound',
        messageId: (message as any)._id?.toString(),
        phoneNumber: phoneNumber.number,
      });
    } catch (billingError: any) {
      this.logger.error(
        `Billing charge failed for outbound message: ${billingError.message}`,
        billingError.stack,
        this.LOG_CONTEXT,
      );
    }

    return { conversation, message };
  }

  async createInboundMessage(
    data: ICreateInboundMessage,
  ): Promise<{ conversation: Conversation; message: Message; isNew: boolean }> {
    const existing = await this.messageModel
      .findOne({ telnyxMessageId: data.telnyxMessageId })
      .lean()
      .exec();

    if (existing) {
      this.logger.warn(
        `Duplicate inbound message ignored: ${data.telnyxMessageId}`,
        this.LOG_CONTEXT,
      );
      const conv = await this.conversationModel
        .findById(existing.conversationId)
        .lean()
        .exec();
      return {
        conversation: conv as any,
        message: existing as any,
        isNew: false,
      };
    }

    const conversation = await this.findOrCreateConversation({
      phoneNumberId: data.phoneNumberId,
      userId: data.userId,
      adminId: data.adminId,
      externalNumber: data.externalNumber,
      lastMessageText: data.text,
      lastMessageDirection: MessageDirection.INBOUND,
      lastMessageAt: data.receivedAt || new Date(),
      incrementUnread: true,
    });

    const hasMedia = data.mediaUrls && data.mediaUrls.length > 0;
    const message = await this.createMessage({
      conversationId: new Types.ObjectId((conversation as any)._id),
      phoneNumberId: data.phoneNumberId,
      userId: data.userId,
      adminId: data.adminId,
      telnyxMessageId: data.telnyxMessageId,
      direction: MessageDirection.INBOUND,
      from: data.from,
      to: data.to,
      text: data.text,
      status: MessageStatus.RECEIVED,
      type: hasMedia ? 'MMS' : (data.type || 'SMS'),
      cost: data.cost,
      mediaUrls: data.mediaUrls || [],
      receivedAt: data.receivedAt || new Date(),
    });

    if (data.userId) {
      this.messagingGateway.emitToUser(data.userId.toString(), 'message:new', {
        conversation,
        message,
      });

      this.notificationsService
        .create({
          userId: data.userId.toString(),
          adminId: data.adminId.toString(),
          type: NotificationType.NEW_MESSAGE,
          title: `New message from ${data.from}`,
          body: data.text ? data.text.substring(0, 200) : (hasMedia ? 'Sent an attachment' : ''),
          data: {
            conversationId: (conversation as any)._id.toString(),
            messageId: (message as any)._id.toString(),
            senderNumber: data.from,
          },
        })
        .catch((err) => {
          this.logger.warn(`Failed to create notification: ${err.message}`, this.LOG_CONTEXT);
        });
    }

    return { conversation, message, isNew: true };
  }

  async updateOutboundMessageStatus(
    telnyxMessageId: string,
    status: MessageStatus,
    cost?: string,
    errorCode?: string,
    errorMessage?: string,
  ): Promise<Message | null> {
    const now = new Date();
    const updateData: any = { status };

    if (cost) updateData.cost = cost;
    if (errorCode) updateData.errorCode = errorCode;
    if (errorMessage) updateData.errorMessage = errorMessage;
    if (status === MessageStatus.DELIVERED) updateData.deliveredAt = now;

    const message = await this.messageModel
      .findOneAndUpdate(
        { telnyxMessageId, direction: MessageDirection.OUTBOUND },
        { $set: updateData },
        { new: true },
      )
      .lean()
      .exec();

    if (message) {
      this.messagingGateway.emitToUser(
        message.userId.toString(),
        'message:status',
        { telnyxMessageId, status, errorMessage },
      );
    }

    return message as any;
  }

  async getConversations(
    userId: Types.ObjectId,
    filters: { search?: string } = {},
    pagination: { page?: number; limit?: number } = {},
  ) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;
    const query: any = { userId, deletedByUser: { $ne: true } };

    if (filters.search) {
      query.externalNumber = { $regex: filters.search, $options: 'i' };
    }

    const [data, total] = await Promise.all([
      this.conversationModel
        .find(query)
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.conversationModel.countDocuments(query).exec(),
    ]);

    let enriched: any[] = data;
    if (data.length > 0) {
      const phoneNumbers = data.map((c) => c.externalNumber);
      const contactMap = await this.contactsService.resolveContactNames(
        { userId },
        phoneNumbers,
      );
      enriched = data.map((c) => ({
        ...c,
        contactName: contactMap.get(c.externalNumber) ?? null,
      }));
    }

    return { data: enriched, total, page, limit };
  }

  async getConversationsByPhoneNumber(
    phoneNumberId: Types.ObjectId,
    filters: { search?: string } = {},
    pagination: { page?: number; limit?: number } = {},
  ) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;
    const query: any = { phoneNumberId, deletedByUser: { $ne: true } };

    if (filters.search) {
      query.externalNumber = { $regex: filters.search, $options: 'i' };
    }

    const [data, total] = await Promise.all([
      this.conversationModel
        .find(query)
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('phoneNumberId', 'number')
        .lean()
        .exec(),
      this.conversationModel.countDocuments(query).exec(),
    ]);

    let enriched: any[] = data;
    if (data.length > 0) {
      const phoneNumbers = data.map((c) => c.externalNumber);
      const contactMap = await this.contactsService.resolveContactNamesByPhoneNumberId(
        phoneNumberId,
        phoneNumbers,
      );
      enriched = data.map((c) => ({
        ...c,
        contactName: contactMap.get(c.externalNumber) ?? null,
      }));
    }

    return { data: enriched, total, page, limit };
  }

  async assertConversationBelongsToPhoneNumber(
    conversationId: string,
    phoneNumberId: Types.ObjectId,
  ): Promise<void> {
    const conv = await this.conversationModel
      .findById(conversationId)
      .select('phoneNumberId')
      .lean()
      .exec();
    if (!conv || conv.phoneNumberId.toString() !== phoneNumberId.toString()) {
      throw new ForbiddenException('Conversation does not belong to your phone number');
    }
  }

  async assertAdminCanReadConversation(
    conversationId: string,
    adminId: Types.ObjectId,
    phoneNumberId?: Types.ObjectId,
  ): Promise<Types.ObjectId> {
    const conv = await this.conversationModel
      .findById(conversationId)
      .select('phoneNumberId adminId')
      .lean()
      .exec();
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.adminId.toString() !== adminId.toString()) {
      throw new ForbiddenException('Conversation belongs to another account');
    }
    if (phoneNumberId && conv.phoneNumberId.toString() !== phoneNumberId.toString()) {
      throw new ForbiddenException('Conversation does not belong to the selected phone number');
    }
    return conv.phoneNumberId as Types.ObjectId;
  }

  async getAdminConversations(
    adminId: Types.ObjectId,
    filters: { search?: string } = {},
    pagination: { page?: number; limit?: number } = {},
  ) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;
    const query: any = { adminId, deletedByUser: { $ne: true } };

    if (filters.search) {
      query.externalNumber = { $regex: filters.search, $options: 'i' };
    }

    const [data, total] = await Promise.all([
      this.conversationModel
        .find(query)
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('phoneNumberId', 'number')
        .lean()
        .exec(),
      this.conversationModel.countDocuments(query).exec(),
    ]);

    let enriched: any[] = data;
    if (data.length > 0) {
      const phoneNumbers = data.map((c) => c.externalNumber);
      const contactMap = await this.contactsService.resolveContactNames(
        { adminId },
        phoneNumbers,
      );
      enriched = data.map((c) => ({
        ...c,
        contactName: contactMap.get(c.externalNumber) ?? null,
      }));
    }

    return { data: enriched, total, page, limit };
  }

  async getConversationById(
    conversationId: string,
    requestUserId: Types.ObjectId,
    isAdmin = false,
  ): Promise<Conversation> {
    const filter: any = { _id: conversationId };
    if (isAdmin) {
      filter.adminId = requestUserId;
    }

    const conversation = await this.conversationModel
      .findOne(filter)
      .lean()
      .exec();

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation as any;
  }

  async getMessages(
    conversationId: string,
    requestUserId: Types.ObjectId,
    pagination: { page?: number; limit?: number } = {},
    isAdmin = false,
  ) {
    const conversation = await this.getConversationById(
      conversationId,
      requestUserId,
      isAdmin,
    );
    const { page = 1, limit = 50 } = pagination;
    const skip = (page - 1) * limit;

    const messageFilter: any = { conversationId: (conversation as any)._id };
    if (!isAdmin) {
      messageFilter.deletedByUser = { $ne: true };
    }

    const [rawData, total] = await Promise.all([
      this.messageModel
        .find(messageFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'firstName lastName')
        .populate('phoneNumberId', 'number')
        .lean()
        .exec(),
      this.messageModel
        .countDocuments(messageFilter)
        .exec(),
    ]);

    const data = rawData.map(({ cost, errorCode, ...rest }) => rest);

    return { data, total, page, limit };
  }

  async markConversationRead(
    conversationId: string,
    requestUserId: Types.ObjectId,
    isAdmin = false,
  ): Promise<void> {
    const filter: any = { _id: conversationId };
    if (isAdmin) {
      filter.adminId = requestUserId;
    } else {
      filter.userId = requestUserId;
    }

    const result = await this.conversationModel.updateOne(
      filter,
      { $set: { unreadCount: 0 } },
    );

    if (result.matchedCount === 0) {
      throw new NotFoundException('Conversation not found');
    }
  }

  async softDeleteConversation(
    conversationId: string,
    requestUserId: Types.ObjectId,
  ): Promise<void> {
    const result = await this.conversationModel.updateOne(
      { _id: conversationId, userId: requestUserId },
      { $set: { deletedByUser: true, deletedAt: new Date() } },
    );

    if (result.matchedCount === 0) {
      throw new NotFoundException('Conversation not found');
    }
  }

  async softDeleteMessage(
    messageId: string,
    requestUserId: Types.ObjectId,
  ): Promise<void> {
    const message = await this.messageModel
      .findOne({ _id: messageId, userId: requestUserId })
      .lean()
      .exec();

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    await this.messageModel.updateOne(
      { _id: messageId },
      { $set: { deletedByUser: true, deletedAt: new Date() } },
    );

    const nextMessage = await this.messageModel
      .findOne({
        conversationId: message.conversationId,
        deletedByUser: { $ne: true },
        _id: { $ne: message._id },
      })
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    const updateData: any = {};
    if (nextMessage) {
      updateData.lastMessageText = nextMessage.text
        ? nextMessage.text.substring(0, 100)
        : (nextMessage.mediaUrls?.length ? 'Attachment' : '');
      updateData.lastMessageDirection = nextMessage.direction;
      updateData.lastMessageAt = (nextMessage as any).createdAt;
    } else {
      updateData.lastMessageText = '';
      updateData.lastMessageDirection = undefined;
    }

    await this.conversationModel.updateOne(
      { _id: message.conversationId },
      { $set: updateData },
    );
  }

  private async findOrCreateConversation(data: {
    phoneNumberId: Types.ObjectId;
    userId?: Types.ObjectId | null;
    adminId: Types.ObjectId;
    externalNumber: string;
    lastMessageText?: string;
    lastMessageDirection?: MessageDirection;
    lastMessageAt?: Date;
    incrementUnread?: boolean;
  }): Promise<Conversation> {
    const filter = {
      phoneNumberId: data.phoneNumberId,
      externalNumber: data.externalNumber,
    };

    const update: any = {
      $setOnInsert: {
        userId: data.userId,
        adminId: data.adminId,
      },
      $set: {
        lastMessageText: data.lastMessageText
          ? data.lastMessageText.substring(0, 100)
          : undefined,
        lastMessageDirection: data.lastMessageDirection,
        lastMessageAt: data.lastMessageAt || new Date(),
        deletedByUser: false,
        deletedAt: undefined,
      },
    };

    if (data.incrementUnread) {
      update.$inc = { unreadCount: 1 };
    }

    const conversation = await this.conversationModel
      .findOneAndUpdate(filter, update, { upsert: true, new: true })
      .lean()
      .exec();

    return conversation as any;
  }

  private async createMessage(data: {
    conversationId: Types.ObjectId;
    phoneNumberId: Types.ObjectId;
    userId?: Types.ObjectId | null;
    adminId: Types.ObjectId;
    telnyxMessageId: string;
    direction: MessageDirection;
    from: string;
    to: string;
    text: string;
    status: MessageStatus;
    type?: string;
    cost?: string;
    mediaUrls?: string[];
    sentAt?: Date;
    receivedAt?: Date;
  }): Promise<Message> {
    try {
      const message = new this.messageModel(data);
      return await message.save();
    } catch (error) {
      if (error.code === 11000) {
        throw new ConflictException(
          `Message with ID ${data.telnyxMessageId} already exists`,
        );
      }
      throw error;
    }
  }
}
