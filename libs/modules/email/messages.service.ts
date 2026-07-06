import { HttpService } from '@nestjs/axios';
import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';

// import { WildErrorCode } from 'src/common/enums/wildduck.enum';
// import { RequestUser } from 'src/common/types/request-user.type';
// import { MessageQueryDto, StatusEnum } from './dto/list-messages.query';
import {
  Message,
  PaginatedMessagesResponse,
  PaginatedStaredMessagesResponse,
  TDeliveryEmailReq,
  TDelMessage,
  TEmailDeliveryRes,
  TGetSource,
  TMessageInfoRes,
  TMessageUpdateRes,
} from './types';
import { UpdateMessageDto } from './dto/update-message.dto';
import { GetStaredMessageDto } from './dto/stared-messges.dto';
import { Response } from 'express';
import { RequestUser } from '@/libs/common/types/request-user.type';
import { MessageQueryDto } from './dto/list-messages.query';
import { WildErrorCode } from '../auth/enums/wildduck.enum';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
@Injectable()
export class MessagesService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService<TAllConfig>,
  ) {}
  private defaults = {
    baseURL: this.configService.get('wildduck.baseUrl', { infer: true }),
    headers: {
      'X-Access-Token': this.configService.get('wildduck.accessToken', {
        infer: true,
      }),
    },
  };
  async getMessagesInMailbox(
    { id }: RequestUser,
    mailboxId: string,
    mailboxUserId: string,
    query: MessageQueryDto,
  ): Promise<PaginatedMessagesResponse> {
    // const isUnseen = query.unseen === StatusEnum.UNREAD;
    try {
      const queryParams = {
        next: query.next || undefined,
        previous: query.previous || undefined,
        limit: query.limit || undefined,
        order: query.order || 'asc',
        unseen: false,
      };
      const response =
        await this.httpService.axiosRef.get<PaginatedMessagesResponse>(
          `/users/${mailboxUserId}/mailboxes/${mailboxId}/messages`,
          {
            params: queryParams,
            ...this.defaults,
          },
        );
      const data = response.data;

      const paginatedResponse: PaginatedMessagesResponse = {
        success: data.success,
        total: data.total,
        page: query.page || 1,
        previousCursor: data.previousCursor,
        nextCursor: data.nextCursor,
        specialUse: data.specialUse,
        results: data.results.map(
          (message): Message => ({
            id: message.id,
            mailbox: message.mailbox,
            thread: message.thread,
            threadMessageCount: message.threadMessageCount,
            from: message.from,
            to: message.to,
            cc: message.cc,
            bcc: message.bcc,
            messageId: message.messageId,
            subject: message.subject,
            date: message.date,
            idate: message.idate,
            intro: message.intro,
            attachments: message.attachments,
            size: message.size,
            seen: message.seen,
            deleted: message.deleted,
            flagged: message.flagged,
            draft: message.draft,
            answered: message.answered,
            forwarded: message.forwarded,
            references: message.references,
            bimi: message.bimi,
            contentType: message.contentType,
            encrypted: message.encrypted,
            metaData: message.metaData,
            headers: message.headers,
          }),
        ),
      };

      return paginatedResponse;
    } catch (error) {
      const data = error?.response?.data.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'AUth Failed',
          });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
          });
      }
    }
  }

  async getMessageDetails(
    userId: string,
    mailboxId: string,
    messageId: number,
  ) {
    try {
      const response = await this.httpService.axiosRef.get<TMessageInfoRes>(
        '/users/' +
          userId +
          '/mailboxes/' +
          mailboxId +
          '/messages/' +
          messageId,
        { ...this.defaults },
      );
      return response.data;
    } catch (error) {
      const data = error?.response?.data.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'AUth Failed',
          });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
          });
      }
    }
  }
  async updateMessage(
    userId: string,
    mailboxId: string,
    messageId: string,
    updateMessageDto: UpdateMessageDto,
  ) {
    try {
      const response = await this.httpService.axiosRef.put<TMessageUpdateRes>(
        `/users/${userId}/mailboxes/${mailboxId}/messages/${messageId}`,
        updateMessageDto,
        {
          ...this.defaults,
        },
      );
      console.log(response.data);
      return response.data;
    } catch (error) {
      const data = error?.response?.data?.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
        case WildErrorCode.UserNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'Auth Failed',
          });
        case WildErrorCode.MessageNotFound:
          throw new NotFoundException({
            message: 'Message Not Found',
          });
        // case WildErrorCode.MailboxNotFound:
        //   throw new NotFoundException({
        //     message: 'Mailbox Not Found',
        //   });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
            error: error?.response?.data?.error || error?.message,
          });
      }
    }
  }

  async deliverMail(userId: string, msgBody: TDeliveryEmailReq) {
    try {
      const response = await this.httpService.axiosRef.post<TEmailDeliveryRes>(
        '/users/' + userId + '/submit',
        msgBody,
        {
          ...this.defaults,
        },
      );
      return response.data;
    } catch (error) {
      const data = error?.response?.data.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'Auth Failed',
          });
        case WildErrorCode.InputValidationError:
          throw new UnprocessableEntityException({
            message: 'Input validation failed',
            errors: error?.details,
          });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
          });
      }
    }
  }
  async deleteMessage(userId: string, mailboxId: string, messageId: string) {
    try {
      const response = await this.httpService.axiosRef.delete<TDelMessage>(
        '/users/' +
          userId +
          '/mailboxes/' +
          mailboxId +
          '/messages/' +
          messageId,
        {
          ...this.defaults,
        },
      );
      console.log(response.data);
      return response.data;
    } catch (error) {
      const data = error?.response?.data.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'Auth Failed',
          });
        case WildErrorCode.MessageNotFound:
          throw new NotFoundException({
            message: 'Message Not Found',
          });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
          });
      }
    }
  }
  async getStaredMessages(
    userId: string,
    query: GetStaredMessageDto,
  ): Promise<PaginatedStaredMessagesResponse> {
    // console.log("id,toke",id,token)
    try {
      const queryParams = {
        next: query.next || undefined,
        previous: query.previous || undefined,
        limit: query.limit || undefined,
        order: query.order || 'asc',
        flagged: true,
      };
      const response =
        await this.httpService.axiosRef.get<PaginatedStaredMessagesResponse>(
          `/users/${userId}/search`,
          { params: queryParams, ...this.defaults },
        );
      const data = response.data;

      const paginatedResponse: PaginatedStaredMessagesResponse = {
        success: data.success,
        total: data.total,
        page: query.page || 1,
        previousCursor: data.previousCursor,
        nextCursor: data.nextCursor,
        results: data.results.map(
          (message): Message => ({
            id: message.id,
            mailbox: message.mailbox,
            thread: message.thread,
            threadMessageCount: message.threadMessageCount,
            from: message.from,
            to: message.to,
            cc: message.cc,
            bcc: message.bcc,
            messageId: message.messageId,
            subject: message.subject,
            date: message.date,
            idate: message.idate,
            intro: message.intro,
            attachments: message.attachments,
            size: message.size,
            seen: message.seen,
            deleted: message.deleted,
            flagged: message.flagged,
            draft: message.draft,
            answered: message.answered,
            forwarded: message.forwarded,
            references: message.references,
            bimi: message.bimi,
            contentType: message.contentType,
            encrypted: message.encrypted,
            metaData: message.metaData,
            headers: message.headers,
          }),
        ),
      };

      return paginatedResponse;
    } catch (error) {
      const data = error?.response?.data.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'AUth Failed',
          });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
          });
      }
    }
  }

  async getScheduled(
    { id }: RequestUser,
    query: GetStaredMessageDto,
  ): Promise<PaginatedStaredMessagesResponse> {
    try {
      const currentDate = new Date().toISOString(); //
      const futureDate = '2050-01-01T00:00:00Z';
      const queryParams = {
        next: query.next || undefined,
        previous: query.previous || undefined,
        limit: query.limit || undefined,
        order: 'desc',
        // datestart: currentDate,
        // dateend: futureDate,
      };
      const response =
        await this.httpService.axiosRef.get<PaginatedStaredMessagesResponse>(
          `/users/${id}/search`,
          {
            params: queryParams,
            ...this.defaults,
          },
        );
      const data = response.data;
      const filteredResults = data.results.filter(
        // console.log(new Date(message.date), new Date(currentDate));
        (message) => new Date(message.date) > new Date(currentDate),
      );

      const paginatedResponse: PaginatedStaredMessagesResponse = {
        success: data.success,
        total: filteredResults.length, // Update the total count based on the filtered results
        page: query.page || 1,
        previousCursor: data.previousCursor,
        nextCursor: data.nextCursor,
        results: filteredResults.map(
          (message): Message => ({
            id: message.id,
            mailbox: message.mailbox,
            thread: message.thread,
            threadMessageCount: message.threadMessageCount,
            from: message.from,
            to: message.to,
            cc: message.cc,
            bcc: message.bcc,
            messageId: message.messageId,
            subject: message.subject,
            date: message.date,
            idate: message.idate,
            intro: message.intro,
            attachments: message.attachments,
            size: message.size,
            seen: message.seen,
            deleted: message.deleted,
            flagged: message.flagged,
            draft: message.draft,
            answered: message.answered,
            forwarded: message.forwarded,
            references: message.references,
            bimi: message.bimi,
            contentType: message.contentType,
            encrypted: message.encrypted,
            metaData: message.metaData,
            headers: message.headers,
          }),
        ),
      };

      return paginatedResponse;
    } catch (error) {
      const data = error?.response?.data.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'AUth Failed',
          });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
          });
      }
    }
  }
  async getAttachment(
    { id }: RequestUser,
    mailboxId: string,
    messageId: string,
    attachmentId: string,
    res: Response,
  ) {
    try {
      const response = await this.httpService.axiosRef.get(
        `/users/${id}/mailboxes/${mailboxId}/messages/${messageId}/attachments/${attachmentId}`,
        {
          responseType: 'stream',
          ...this.defaults,
        },
      );

      res.status(response.status);
      // In your NestJS controller
      Object.keys(response.headers).forEach((key) => {
        res.setHeader(key, response.headers[key]);
      });

      // Pipe the stream directly to client
      response.data.pipe(res);

      // Handle stream finish and errors
      response.data.on('end', () => {
        console.log('Streaming finished');
        //   res.end()
      });

      response.data.on('error', (err) => {
        console.error('Stream error:', err);
        if (!res.headersSent) {
          res.status(500).send('Error streaming content');
        }
        res.end();
      });

      // response
      // Optionally set Content-Disposition if you want to suggest a filename
      // res.setHeader('Content-Disposition', 'attachment; filename="attachment.bin"');

      response.data.pipe(res);
    } catch (error) {
      throw new InternalServerErrorException({
        message: 'Failed to get attachment',
      });
    }
  }
  async uploadFile({ id }: RequestUser, file: Express.Multer.File) {
    const base64Content = file.buffer.toString('base64'); // Convert file buffer to base64

    const payload = {
      filename: file.originalname, // Name of the file
      contentType: file.mimetype, // MIME type of the file
      encoding: 'base64', // The encoding type (base64)
      content: base64Content, // The actual file content in base64 format
    };

    try {
      // Call the third-party API using Axios
      const response = await this.httpService.axiosRef.post(
        `/users/${id}/storage`,
        payload,
      );

      return response.data; // Return the response data from the API
    } catch (error) {
      console.error('Error uploading file to Wildduck:', error);
      throw new InternalServerErrorException(
        'Error uploading file to Wildduck',
      );
    }
  }
  async getMessageSource(userId: string, mailboxId: string, messageId: string) {
    try {
      const response = await this.httpService.axiosRef.get<TGetSource>(
        '/users/' +
          userId +
          '/mailboxes/' +
          mailboxId +
          '/messages/' +
          messageId +
          '/message.eml',
        { ...this.defaults },
      );
      return response.data;
    } catch (error) {
      const data = error?.response?.data.code;
      switch (data) {
        case WildErrorCode.FilterNotFound:
          throw new NotFoundException({
            message: 'User Not Found',
          });
        case WildErrorCode.InvalidToken:
          throw new UnauthorizedException({
            message: 'AUth Failed',
          });
        default:
          throw new InternalServerErrorException({
            message:
              'An unexpected error occurred while processing the request.',
          });
      }
    }
  }
}
