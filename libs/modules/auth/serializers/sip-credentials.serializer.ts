import { Expose } from 'class-transformer';

export class SipCredentialsSerializer {
  @Expose()
  user_name: string;

  @Expose()
  password: string; // This will be AES encrypted

  @Expose()
  connection_name: string;
}
