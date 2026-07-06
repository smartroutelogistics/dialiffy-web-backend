interface NameAddress {
  name: string;
  address: string;
}
export interface TMessageInfoRes {
  success: boolean;
  id: number;
  mailbox: string;
  user: string;
  envelope: object;
  thread: string;
  from: NameAddress;
  replyTo?: object;
  to?: NameAddress;
  cc?: NameAddress;
  bcc?: NameAddress;
  subject: string;
  messageId: string;
  date: string;
  idate?: string;
  list?: object;
  size: number;
  expires?: string;
  seen: boolean;
  deleted: boolean;
  flagged: boolean;
  draft: boolean;
  html?: string[];
  text?: string;
  attachments?: {
    id: string;
    hash?: string;
    filename: string;
    contentType: string;
    disposition: string;
    transferEncoding: string;
    related: boolean;
    sizeKb: number;
  }[];
  verificationResults?: {
    tls: object;
    spf: object;
    dkim: object;
    bimi?: {
      certified?: boolean;
      url?: string;
      image?: string;
      type?: 'VMC' | 'CMC';
    };
  };
  contentType: {
    value: string;
    params: object;
  };
  metaData?: object;
  references?: {
    mailbox: string;
    id: number;
    action: 'reply' | 'replyAll' | 'forward';
    attachments?: object;
  }[];
  files?: object;
  outbound?: object[];
  forwardTargets?: object;
  reference?: object;
  answered: boolean;
  forwarded: boolean;
  encrypted?: boolean;
}
export interface Message {
  id: number;
  mailbox: string;
  thread: string;
  threadMessageCount?: number;
  from: NameAddress;
  to: NameAddress[];
  cc: NameAddress[];
  bcc: NameAddress[];
  messageId: string;
  subject: string;
  date: string;
  idate: string;
  intro: string;
  attachments: boolean;
  size: number;
  seen: boolean;
  deleted: boolean;
  flagged: boolean;
  draft: boolean;
  answered: boolean;
  forwarded: boolean;
  references: object[];
  bimi?: object;
  contentType: object;
  encrypted: boolean;
  metaData: object;
  headers: object;
}

export interface PaginatedMessagesResponse {
  success: boolean;
  total: number;
  page: number;
  previousCursor: object;
  nextCursor: object;
  specialUse: string;
  results: Message[];
}
export interface PaginatedStaredMessagesResponse {
  success: boolean;
  total: number;
  page: number;
  previousCursor: object;
  nextCursor: object;
  results: Message[];
}
export interface TMessageUpdateRes {
  success: boolean;
  id?: Array<{ oldId: string; newId: string }>;
  mailbox?: string;
  updated?: number;
}

export interface TDeliveryEmailReq {
  mailbox: string;
  from: NameAddress;
  replyTo?: NameAddress;
  to: NameAddress[];
  cc?: NameAddress[];
  bcc?: NameAddress[];
  headers?: {
    key: string;
    value: string;
  }[];
  subject?: string;
  text?: string;
  html?: string;
  attachments?: {
    filename: string;
    contentType: string;
    encoding: string;
    contentTransferEncoding: string;
    contentDisposition: 'inline' | 'attachment';
    content: string;
    cid?: string;
  }[];
  meta?: any;
  sess?: string;
  ip?: string;
  isDraft?: boolean;
  reference?: {
    mailbox: string;
    id: number;
    action: 'reply' | 'replyAll' | 'forward';
  };
  draft?: {
    mailbox: string;
    id: string; //message id
  };
  sendTime?: string;
  uploadOnly?: boolean;
  envelope?: {
    from: NameAddress;
    to: NameAddress[];
  };
}

export interface TEmailDeliveryRes {
  success: boolean;
  message: {
    mailbox: string;
    id: number;
    queueId: string;
    thread: string;
    msgid: string;
  };
}

export interface TDelMessage {
  success: boolean;
}

export interface TGetSource {
  success: string;
}
// export interface TMessageUpdateRes {
//   success: boolean;
//   id?: Array<{
//     id: string;
//     mailbox: string;
//   }>;
//   mailbox?: string; // MoveTo mailbox address (if moved)
//   updated?: number; // Number of messages updated (if not moved)
// }
