import { DocumentBuilder } from '@nestjs/swagger';

export const SWAGGER_URL = '/api-docs';

export const SWAGGER_CONFIG = new DocumentBuilder()
  .setTitle('Dialiffy API')
  .setDescription('OpenAPI documentation for Dialiffy API')
  .setVersion('1.0')
  .addBearerAuth({
    type: 'http',
    scheme: 'bearer',
  })
  .addApiKey({
    type: 'apiKey',
    name: 'x-api-key',
    in: 'header',
  })
  .build();
