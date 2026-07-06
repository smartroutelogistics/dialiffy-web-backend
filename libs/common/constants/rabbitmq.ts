export const RABBITMQ_CONSTS = {
  exchanges: {
    payment: {
      name: 'stripe_webhook_exchange',
      type: 'direct',
    } as const,
    dlx: {
      name: 'stripe_dlx_exchange',
      type: 'direct',
    } as const,
    domainVerification: {
      name: 'domain_verification_exchange',
      type: 'direct',
    } as const,
    domainVerificationDlx: {
      name: 'domain_verification_dlx_exchange',
      type: 'direct',
    } as const,
    bulkMailbox: {
      name: 'bulk_mailbox_exchange',
      type: 'direct',
    } as const,
    bulkMailboxDlx: {
      name: 'bulk_mailbox_dlx_exchange',
      type: 'direct',
    } as const,
    shiftDomain: {
      name: 'shift_domain_exchange',
      type: 'direct',
    } as const,
    shiftDomainDlx: {
      name: 'shift_domain_dlx_exchange',
      type: 'direct',
    } as const,
  } as const,
  queues: {
    payment: {
      name: 'stripe_webhook_queue',
      routing_key: 'stripe',
    } as const,
    dlx: {
      name: 'stripe_webhook_dlq',
      routing_key: 'stripe.dlx',
    } as const,
    domainVerification: {
      name: 'domain_verification_queue',
      routing_key: 'domain.verification',
    } as const,
    domainVerificationDlq: {
      name: 'domain_verification_dlq',
      routing_key: 'domain.verification.dlx',
    } as const,
    bulkMailbox: {
      name: 'bulk_mailbox_queue',
      routing_key: 'bulk.mailbox',
    } as const,
    bulkMailboxDlq: {
      name: 'bulk_mailbox_dlq',
      routing_key: 'bulk.mailbox.dlx',
    } as const,
    shiftDomain: {
      name: 'shift_domain_queue',
      routing_key: 'shift.domain',
    } as const,
    shiftDomainDlq: {
      name: 'shift_domain_dlq',
      routing_key: 'shift.domain.dlx',
    } as const,
  } as const,
} as const;
