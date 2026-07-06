import { Expose, Transform } from 'class-transformer';

export class UserCompanySerializer {
  @Expose()
  //eslint-disable-next-line
  @Transform((value) => value.obj._id.toString())
  _id: string;

  @Expose()
  name: string;

  @Expose()
  address: string;

  @Expose()
  zip_code: number;

  @Expose()
  country: string;

  @Expose()
  website: string;

  @Expose()
  phone: string;

  @Expose()
  city: string;

  @Expose()
  state: string;

  @Expose()
  time_zone: string;

  @Expose()
  time_format: string;
}
