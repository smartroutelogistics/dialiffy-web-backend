import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { MessagesService } from './messages.service';
import { SendMessageDto } from './dtos/send-message.dto';
import { GetConversationsDto } from './dtos/get-conversations.dto';
import { GetMessagesDto } from './dtos/get-messages.dto';
import { JwtAuthGuard } from '@/libs/modules/auth/guards/jwt-auth.guard';
import { GetUser } from '@/libs/common/decorators/get-user.decorator';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { CloudinaryService } from '@/libs/common/modules/cloudinary/cloudinary.service';
import { PhoneNumberResolverService } from '@/libs/modules/users/services/phone-number-resolver.service';
import { PhoneNumbersService } from '@/libs/modules/phone-numbers/phone-numbers.service';

@ApiTags('Messages')
@Controller('messages')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly phoneNumberResolverService: PhoneNumberResolverService,
    private readonly phoneNumbersService: PhoneNumbersService,
  ) {}

  @Post('send')
  @ApiOperation({ summary: 'Send an SMS to a phone number' })
  async sendMessage(
    @Body() dto: SendMessageDto,
    @GetUser() requestUser: any,
  ) {
    return this.messagesService.sendMessage(requestUser.id, dto.to, dto.text, dto.mediaUrls, dto.fromPhoneNumberId);
  }

  @Get('conversations')
  @ApiOperation({ summary: 'List conversations for the current user' })
  async getConversations(
    @Query() query: GetConversationsDto,
    @GetUser() requestUser: any,
  ) {
    const isAdmin = this.isAdmin(requestUser);

    if (isAdmin) {
      const phoneNumberId = query.phoneNumberId;
      if (phoneNumberId) {
        await this.phoneNumbersService.assertAdminOwns(phoneNumberId, requestUser.id);
        return this.messagesService.getConversationsByPhoneNumber(
          new Types.ObjectId(phoneNumberId),
          { search: query.search },
          { page: query.page, limit: query.limit },
        );
      }
      return this.messagesService.getAdminConversations(
        new Types.ObjectId(requestUser.id),
        { search: query.search },
        { page: query.page, limit: query.limit },
      );
    }

    const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
    return this.messagesService.getConversationsByPhoneNumber(
      phoneNumberId,
      { search: query.search },
      { page: query.page, limit: query.limit },
    );
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get a single conversation by ID' })
  async getConversation(
    @Param('id') id: string,
    @Query() query: GetConversationsDto,
    @GetUser() requestUser: any,
  ) {
    const isAdmin = this.isAdmin(requestUser);

    if (isAdmin) {
      const phoneNumberId = query.phoneNumberId
        ? new Types.ObjectId(query.phoneNumberId)
        : undefined;
      await this.messagesService.assertAdminCanReadConversation(
        id,
        new Types.ObjectId(requestUser.id),
        phoneNumberId,
      );
    } else {
      const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
      await this.messagesService.assertConversationBelongsToPhoneNumber(id, phoneNumberId);
    }

    return this.messagesService.getConversationById(
      id,
      new Types.ObjectId(requestUser.id),
      isAdmin,
    );
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Get all messages in a conversation' })
  async getMessages(
    @Param('id') conversationId: string,
    @Query() query: GetMessagesDto,
    @GetUser() requestUser: any,
  ) {
    const isAdmin = this.isAdmin(requestUser);

    if (isAdmin) {
      const phoneNumberId = (query as any).phoneNumberId
        ? new Types.ObjectId((query as any).phoneNumberId)
        : undefined;
      await this.messagesService.assertAdminCanReadConversation(
        conversationId,
        new Types.ObjectId(requestUser.id),
        phoneNumberId,
      );
    } else {
      const phoneNumberId = await this.phoneNumberResolverService.resolve(requestUser.id);
      await this.messagesService.assertConversationBelongsToPhoneNumber(conversationId, phoneNumberId);
    }

    return this.messagesService.getMessages(
      conversationId,
      new Types.ObjectId(requestUser.id),
      { page: query.page, limit: query.limit },
      isAdmin,
    );
  }

  @Patch('conversations/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark all messages in a conversation as read' })
  async markRead(
    @Param('id') conversationId: string,
    @GetUser() requestUser: any,
  ) {
    const isAdmin = this.isAdmin(requestUser);
    await this.messagesService.markConversationRead(
      conversationId,
      new Types.ObjectId(requestUser.id),
      isAdmin,
    );
  }

  @Post('upload-media')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a media file for MMS' })
  async uploadMedia(@UploadedFile() file: Express.Multer.File) {
    const result = await this.cloudinaryService.uploadImage(file, 'mms-attachments');
    return { url: result.secure_url };
  }

  @Post('upload-voice')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a voice message for MMS' })
  async uploadVoice(@UploadedFile() file: Express.Multer.File) {
    const result = await this.cloudinaryService.uploadAudio(file.buffer, 'voice-messages');
    return { url: result.secure_url };
  }

  @Delete('conversations/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete a conversation (user only)' })
  async deleteConversation(
    @Param('id') conversationId: string,
    @GetUser() requestUser: any,
  ) {
    await this.messagesService.softDeleteConversation(
      conversationId,
      new Types.ObjectId(requestUser.id),
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete a message (user only)' })
  async deleteMessage(
    @Param('id') messageId: string,
    @GetUser() requestUser: any,
  ) {
    await this.messagesService.softDeleteMessage(
      messageId,
      new Types.ObjectId(requestUser.id),
    );
  }

  private isAdmin(user: any): boolean {
    return user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN;
  }
}
