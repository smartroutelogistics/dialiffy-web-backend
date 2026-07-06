import {
  MessageHandlerErrorBehavior,
  RabbitMQModule,
} from '@golevelup/nestjs-rabbitmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { LoggerModule } from '../logger/logger.module';
import { LoggerService } from '../logger/logger.service';
import { RABBITMQ_CONSTS } from '@/libs/common/constants/rabbitmq';

@Module({
  imports: [
    RabbitMQModule.forRootAsync({
      imports: [ConfigModule, LoggerModule],
      useFactory: (
        configService: ConfigService<TAllConfig>,
        logger: LoggerService,
      ) => {
        const host = configService.get('rabbitmq.host', { infer: true });
        const port = configService.get('rabbitmq.port', { infer: true });
        const username = configService.get('rabbitmq.username', {
          infer: true,
        });
        const password = configService.get('rabbitmq.password', {
          infer: true,
        });
        const RABBITMQ_URL = `amqp://${username}:${password}@${host}:${port}`;

        const { exchanges, queues } = RABBITMQ_CONSTS;
        return {
          exchanges: [
            { name: exchanges.payment.name, type: exchanges.payment.type },
            { name: exchanges.dlx.name, type: exchanges.dlx.type },
            {
              name: exchanges.domainVerification.name,
              type: exchanges.domainVerification.type,
            },
            {
              name: exchanges.domainVerificationDlx.name,
              type: exchanges.domainVerificationDlx.type,
            },
            {
              name: exchanges.bulkMailbox.name,
              type: exchanges.bulkMailbox.type,
            },
            {
              name: exchanges.bulkMailboxDlx.name,
              type: exchanges.bulkMailboxDlx.type,
            },
            {
              name: exchanges.shiftDomain.name,
              type: exchanges.shiftDomain.type,
            },
            {
              name: exchanges.shiftDomainDlx.name,
              type: exchanges.shiftDomainDlx.type,
            },
          ],
          queues: [
            {
              name: queues.payment.name,
              options: {
                durable: true,
                deadLetterExchange: exchanges.dlx.name,
                deadLetterRoutingKey: queues.dlx.routing_key,
              },
            },
            {
              name: queues.dlx.name,
              options: {
                durable: true,
              },
            },
            {
              name: queues.domainVerification.name,
              options: {
                durable: true,
                deadLetterExchange: exchanges.domainVerificationDlx.name,
                deadLetterRoutingKey: queues.domainVerificationDlq.routing_key,
              },
            },
            {
              name: queues.domainVerificationDlq.name,
              options: {
                durable: true,
              },
            },
            {
              name: queues.bulkMailbox.name,
              options: {
                durable: true,
                deadLetterExchange: exchanges.bulkMailboxDlx.name,
                deadLetterRoutingKey: queues.bulkMailboxDlq.routing_key,
              },
            },
            {
              name: queues.bulkMailboxDlq.name,
              options: {
                durable: true,
              },
            },
            {
              name: queues.shiftDomain.name,
              options: {
                durable: true,
                deadLetterExchange: exchanges.shiftDomainDlx.name,
                deadLetterRoutingKey: queues.shiftDomainDlq.routing_key,
              },
            },
            {
              name: queues.shiftDomainDlq.name,
              options: {
                durable: true,
              },
            },
          ],
          uri: RABBITMQ_URL,
          connectionInitOptions: { wait: true },
          prefetchCount: 1, // 👈 limits to 1 unacked message at a time
          defaultSubscribeErrorBehavior: MessageHandlerErrorBehavior.NACK,
          logger,
        };
      },
      inject: [ConfigService, LoggerService],
    }),
  ],
  exports: [RabbitMQModule],
})
export class PostermailRabbitmqModule { }
