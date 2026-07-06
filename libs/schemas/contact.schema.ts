import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

@Schema({ timestamps: true })
export class Contact {
  /**
   * The user who owns this contact (sub-user or admin).
   * Contacts are scoped per user so each user has their own address book.
   */
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: mongoose.Types.ObjectId;

  /**
   * The admin that the owning user belongs to.
   * Allows admins to view contacts across all their sub-users.
   */
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  adminId: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PhoneNumber',
    required: false,
    index: true,
  })
  phoneNumberId?: mongoose.Types.ObjectId;

  /** External phone number in E.164 format (e.g. +15551234567) */
  @Prop({
    required: true,
    trim: true,
    index: true,
  })
  phoneNumber: string;

  @Prop({
    required: true,
    trim: true,
  })
  name: string;

  @Prop({
    trim: true,
    lowercase: true,
  })
  email?: string;

  @Prop({
    trim: true,
  })
  organization?: string;

  @Prop({
    trim: true,
  })
  note?: string;
}

export const ContactSchema = SchemaFactory.createForClass(Contact);

ContactSchema.index(
  { phoneNumberId: 1, phoneNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { phoneNumberId: { $type: 'objectId' } },
  },
);

ContactSchema.index({ phoneNumberId: 1, createdAt: -1 });
ContactSchema.index({ phoneNumberId: 1, name: 'text' });
ContactSchema.index({ userId: 1, phoneNumber: 1 });

export type ContactWithTimestamps = Contact & {
  _id: string | mongoose.Types.ObjectId;
  organization?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type ContactModelFields = keyof ContactWithTimestamps;
export type ContactModelProjection = ProjectionFieldsOf<ContactWithTimestamps>;
