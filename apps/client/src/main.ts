import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import { MongooseExceptionFilter } from '@/libs/common/pipes/mongoose-exception.filter';
import {
  RequestMethod,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import * as basicAuth from 'express-basic-auth';
import mongoose from 'mongoose';
import { ClientAppModule } from './client.module';
import { formatErrors } from '@/libs/common/helpers/validation/format-errors';
import { RequestContextService } from '@/libs/common/modules/request-context/request-context.service';
import { RequestContextInterceptor } from '@/libs/common/interceptors/auth.interceptor';
import { CustomExceptionFilter } from '@/libs/common/utils/http-exception.filter';
import {
  SWAGGER_CONFIG,
  SWAGGER_URL,
} from '@/libs/common/configs/swagger/swagger-config';
import { DEFAULT_APP_CONFIG } from '@/libs/common/configs/defaults';
import * as fs from 'fs';
import * as path from 'path';

async function bootstrap() {


  //overridden default logger
  const app = await NestFactory.create(ClientAppModule, {
    bodyParser: true,
    rawBody: true,
    // logger: true,
    bufferLogs: true,
  });
  app.useGlobalFilters(new MongooseExceptionFilter());
  const logger = app.get(LoggerService);
  app.useLogger(logger);
  
  const configService = app.get(ConfigService<TAllConfig>);
  const allowedOrigins = configService.get('cors.allowedOrigins', {
    infer: true,
  });

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        const formattedErrors = formatErrors(errors) as any[];
        return new UnprocessableEntityException({
          message: 'validation failed',
          errors: formattedErrors,
        });
      },
    }),
  );

  app.setGlobalPrefix(configService.get('app.apiPrefix', { infer: true }), {
    exclude: [
      { path: '', method: RequestMethod.GET },
      { path: '/favicon.ico', method: RequestMethod.GET },
    ],
  });

  const contextService = app.get(RequestContextService);
  app.useGlobalInterceptors(new RequestContextInterceptor(contextService));

  app.useGlobalFilters(
    new CustomExceptionFilter(app.get(HttpAdapterHost), configService, logger),
  );
  const swaggerUser = configService.get('swagger.user', { infer: true });
  const swaggerPassword = configService.get('swagger.password', {
    infer: true,
  });
  if (swaggerUser && swaggerPassword) {
    app.use(
      [SWAGGER_URL],
      basicAuth({
        challenge: true,
        users: { [swaggerUser]: swaggerPassword },
      }),
    );
    // }

    /* enable Swagger docs */
    const documentFactory = () =>
      SwaggerModule.createDocument(app, SWAGGER_CONFIG);
    SwaggerModule.setup(SWAGGER_URL, app, documentFactory);
  }

  const isDbLoggingEnabled = configService.get('database.logging', {
    infer: true,
  });
  if (isDbLoggingEnabled) {
    mongoose.set('debug', { shell: true, color: true });
  }

  const port =
    configService.get('app.client_port', { infer: true }) ||
    DEFAULT_APP_CONFIG.PORT;
  const url =
    configService.get('app.url', { infer: true }) || DEFAULT_APP_CONFIG.URL;
  await app.listen(port, () => {
    logger.log(`Server is up and running at ${url}`, 'SMTPAPP');
  });
}
void bootstrap();
