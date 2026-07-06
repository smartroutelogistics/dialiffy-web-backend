import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { HttpAdapterHost } from '@nestjs/core';
import { LoggerService } from '../modules/logger/logger.service';

@Catch()
export class CustomExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly configService: ConfigService<TAllConfig>,
    private readonly logger: LoggerService,
  ) {}

  catch(exception: HttpException | Error, host: ArgumentsHost): void {
    // In certain situations `httpAdapter` might not be available in the
    // constructor method, thus we should resolve it here.
    const { httpAdapter } = this.httpAdapterHost;

    const ctx = host.switchToHttp();
    const httpStatus =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const env = this.configService.get('app.env', { infer: true });

    //set error message
    let message = '';
    let errors: any[] = [];
    let type: string = '';
    let data: any;
    let tokenType: string = '';
    if (exception instanceof HttpException) {
      const {
        message: errorMessage,
        errors: errorsData,
        type: errorType,
        data: errorData,
        tokenType: errorTokenType,
      } = exception.getResponse() as {
        message: string;
        errors: any[];
        type: string;
        data?: any;
        tokenType?: string;
      };
      message = errorMessage;
      if (errorsData && errorsData.length > 0) {
        errors = errorsData;
      }
      if (errorType) type = errorType;
      if (errorData) data = errorData;
      if (errorTokenType) tokenType = errorTokenType;
      this.logger.error(
        message,
        exception?.stack,
        exception?.name,
        exception?.getStatus(),
        data,
      );
    } else {
      message = 'Internal Server Error';
    }
    const responseBody = new ErrorResponse(
      httpStatus,
      message,
      errors,
      type,
      data,
      tokenType,
    );

    if (env !== 'production') {
      responseBody.path = httpAdapter.getRequestUrl(ctx.getRequest());
      responseBody.timestamp = new Date().toISOString();
      if (exception.stack) responseBody.stack = exception.stack;
    }

    //log error to console
    if (!(exception instanceof HttpException)) {
      // if(exception instanceof MongooseError){
      // }
      this.logger.error(
        exception?.message,
        exception?.stack,
        'UncaughtException',
        500,
        exception,
      );
    }

    httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
  }
}

class ErrorResponse {
  statusCode: number;
  message: string;
  errors?: any[];
  tokenType?: string;
  data?: any;
  path?: string;
  stack?: string;
  timestamp?: string;
  type?: string;

  constructor(
    statusCode: number,
    message: string,
    errors?: any[],
    type?: string,
    data?: any,
    tokenType?: string,
  ) {
    this.statusCode = statusCode;
    this.message = message;
    if (errors) this.errors = errors;
    if (type) this.type = type;
    if (data) this.data = data;
    if (tokenType) this.tokenType = tokenType;
  }
}
