import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { RABBITMQ_CONSTS } from '../constants/rabbitmq';
const { exchanges, queues } = RABBITMQ_CONSTS;

export const RabbitStripeSubscribe = () => {
  const exchange = exchanges.payment.name;
  const routingKey = queues.payment.routing_key;
  const queue = queues.payment.name;

  return RabbitSubscribe({
    exchange,
    routingKey,
    queue,
    allowNonJsonMessages: true,
    queueOptions: {
      deadLetterExchange: exchanges.dlx.name,
      deadLetterRoutingKey: queues.dlx.routing_key,
      durable: true,
    },
  });
};

export const RabbitStripeDlqSubscribe = () => {
  return RabbitSubscribe({
    exchange: exchanges.dlx.name,
    routingKey: queues.dlx.routing_key,
    queue: queues.dlx.name,
    allowNonJsonMessages: true,
    queueOptions: {
      durable: true,
    },
  });
};

export const RabbitDomainVerificationSubscribe = () => {
  const exchange = exchanges.domainVerification.name;
  const routingKey = queues.domainVerification.routing_key;
  const queue = queues.domainVerification.name;

  return RabbitSubscribe({
    exchange,
    routingKey,
    queue,
    allowNonJsonMessages: true,
    queueOptions: {
      deadLetterExchange: exchanges.domainVerificationDlx.name,
      deadLetterRoutingKey: queues.domainVerificationDlq.routing_key,
      durable: true,
    },
  });
};

export const RabbitDomainVerificationDlqSubscribe = () => {
  return RabbitSubscribe({
    exchange: exchanges.domainVerificationDlx.name,
    routingKey: queues.domainVerificationDlq.routing_key,
    queue: queues.domainVerificationDlq.name,
    allowNonJsonMessages: true,
    queueOptions: {
      durable: true,
    },
  });
};

export const RabbitBulkMailboxSubscribe = () => {
  const exchange = exchanges.bulkMailbox.name;
  const routingKey = queues.bulkMailbox.routing_key;
  const queue = queues.bulkMailbox.name;

  return RabbitSubscribe({
    exchange,
    routingKey,
    queue,
    allowNonJsonMessages: true,
    queueOptions: {
      deadLetterExchange: exchanges.bulkMailboxDlx.name,
      deadLetterRoutingKey: queues.bulkMailboxDlq.routing_key,
      durable: true,
    },
  });
};

export const RabbitBulkMailboxDlqSubscribe = () => {
  return RabbitSubscribe({
    exchange: exchanges.bulkMailboxDlx.name,
    routingKey: queues.bulkMailboxDlq.routing_key,
    queue: queues.bulkMailboxDlq.name,
    allowNonJsonMessages: true,
    queueOptions: {
      durable: true,
    },
  });
};

export const RabbitShiftDomainSubscribe = () => {
  const exchange = exchanges.shiftDomain.name;
  const routingKey = queues.shiftDomain.routing_key;
  const queue = queues.shiftDomain.name;

  return RabbitSubscribe({
    exchange,
    routingKey,
    queue,
    allowNonJsonMessages: true,
    queueOptions: {
      deadLetterExchange: exchanges.shiftDomainDlx.name,
      deadLetterRoutingKey: queues.shiftDomainDlq.routing_key,
      durable: true,
    },
  });
};

export const RabbitShiftDomainDlqSubscribe = () => {
  return RabbitSubscribe({
    exchange: exchanges.shiftDomainDlx.name,
    routingKey: queues.shiftDomainDlq.routing_key,
    queue: queues.shiftDomainDlq.name,
    allowNonJsonMessages: true,
    queueOptions: {
      durable: true,
    },
  });
};
