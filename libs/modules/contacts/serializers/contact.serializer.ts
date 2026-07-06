import { Expose, Transform } from 'class-transformer';

export class ContactSerializer {
  @Expose()
  @Transform((value) => value.obj._id.toString())
  _id: string;

  @Expose()
  @Transform((value) => {
    const p = value.obj.phoneNumberId;
    if (!p) return null;
    if (typeof p === 'object' && 'number' in p) {
      return { _id: p._id?.toString(), number: p.number };
    }
    return p.toString();
  })
  phoneNumberId?: { _id: string; number: string } | string | null;

  @Expose()
  phoneNumber: string;

  @Expose()
  name: string;

  @Expose()
  email?: string;

  @Expose()
  organization?: string;

  @Expose()
  note?: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;
}
