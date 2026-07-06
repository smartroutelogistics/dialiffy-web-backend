import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';

@Schema({ timestamps: true, collection: 'migration_contact_dedup_audit' })
export class ContactDedupAudit {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'PhoneNumber', required: true })
  phoneNumberId: mongoose.Types.ObjectId;

  @Prop({ required: true })
  externalPhone: string;

  @Prop({ type: mongoose.Schema.Types.ObjectId, required: true })
  kept: mongoose.Types.ObjectId;

  @Prop({ type: [mongoose.Schema.Types.ObjectId], required: true })
  removed: mongoose.Types.ObjectId[];

  @Prop({ type: Date, required: true })
  runAt: Date;
}

export const ContactDedupAuditSchema = SchemaFactory.createForClass(ContactDedupAudit);
