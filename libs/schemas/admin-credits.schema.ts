import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { CreditBucket } from '../common/enums/credit-bucket.enum';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

@Schema({ timestamps: true })
export class AdminCredits {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  })
  adminId: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.Decimal128,
    default: 0,
  })
  planCredits: mongoose.Types.Decimal128;

  @Prop({
    type: mongoose.Schema.Types.Decimal128,
    default: 0,
  })
  walletCredits: mongoose.Types.Decimal128;

  @Prop({
    enum: CreditBucket,
    default: CreditBucket.NONE,
  })
  activeBucket: CreditBucket;

  @Prop({
    default: false,
  })
  serviceEnabled: boolean;
}

export const AdminCreditsSchema = SchemaFactory.createForClass(AdminCredits);

AdminCreditsSchema.index({ adminId: 1 }, { unique: true });

export type AdminCreditsWithTimestamps = AdminCredits & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminCreditsModelFields = keyof AdminCreditsWithTimestamps;
export type AdminCreditsModelProjection = ProjectionFieldsOf<AdminCreditsWithTimestamps>;
