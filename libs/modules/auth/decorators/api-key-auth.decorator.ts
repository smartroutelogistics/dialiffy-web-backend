import { applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiSecurity } from '@nestjs/swagger';

/**
 * Swagger decorator for API Key authentication
 * Adds API documentation for x-api-key header
 */
export function ApiKeyAuth(): ClassDecorator & MethodDecorator {
  return applyDecorators(
    ApiSecurity('api-key'),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      required: true,
      example: 'sk_1a2b3c4d5e6f7g8h9i0j...',
    }),
  );
}
