import { Prop } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export class RefreshToken extends Document {
  @Prop({ type: String, required: false })
  userAgent?: string;

  @Prop({ type: String, required: false })
  ipAddress?: string;

  @Prop({ type: String, required: false })
  browser?: string;

  @Prop({ type: String, required: false })
  os?: string;

  @Prop({ default: false })
  isRevoked: boolean;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: false, default: null })
  parentTokenId?: Types.ObjectId | null;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  lineageId: Types.ObjectId;

  @Prop({ type: Date, required: true })
  absoluteExpiresAt: Date;

  @Prop({ type: Date, required: false, default: null })
  rotatedAt?: Date | null;

  @Prop({ type: Date, default: () => new Date() })
  lastActivityAt: Date;
}
