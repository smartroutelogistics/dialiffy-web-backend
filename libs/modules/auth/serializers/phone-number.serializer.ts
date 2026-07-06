import { Expose, Type, Transform } from 'class-transformer';
import { SipCredentialsSerializer } from './sip-credentials.serializer';

export class PhoneNumberSerializer {
  @Expose()
  //eslint-disable-next-line
  @Transform((value) => value.obj._id?.toString())
  _id: string;

  @Expose()
  number: string;

  @Expose()
  country: string;

  @Expose()
  provider: string;

  @Expose()
  status: string;

  @Expose()
  @Type(() => SipCredentialsSerializer)
  sip_connection?: SipCredentialsSerializer;
}
