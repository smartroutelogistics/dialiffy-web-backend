import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerAsyncOptions, ThrottlerStorage } from '@nestjs/throttler';
import { getThrottlerStorageRedisService } from '../../helpers/throttling/get-throttler-storage-redis-service';
import { ThrottlerName } from '../../enums/throttler-name.enum';

export const globalThrottlerConfig: ThrottlerAsyncOptions = {
  imports: [ConfigModule],
  useFactory: (configService: ConfigService) => {
    const storageEngine = configService.get<string>('rate_limit.storage');
    const storageOpts: { storage?: ThrottlerStorage } = {};
    if (storageEngine === 'redis') {
      storageOpts.storage = getThrottlerStorageRedisService(configService);
    }
    return {
      ...storageOpts,
      throttlers: [
        {
          name: ThrottlerName.GLOBAL, // overriding the default name 'default' with 'global' for clarity and consistency
          ttl: configService.get<number>('rate_limit.global.ttl') || 1000, // in miliseconds
          limit: configService.get<number>('rate_limit.global.limit') || 100, // no of requests per ttl
        },
      ],
    };
  },
  inject: [ConfigService],
};
