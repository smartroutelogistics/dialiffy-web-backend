import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { TransactionType } from '../common/enums/transaction-type.enum';
import { CreditBucket } from '../common/enums/credit-bucket.enum';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

function transformDecimal128(ret: any) {
  for (const key of ['amount', 'balanceAfter']) {
    const v = ret[key];
    if (v != null && typeof v === 'object') {
      if (v.$numberDecimal !== undefined) {
        ret[key] = v.$numberDecimal;
      } else if (typeof v.toString === 'function') {
        ret[key] = v.toString();
      }
    }
  }
  return ret;
}

@Schema({
  timestamps: { createdAt: true, updatedAt: false },
  toJSON: { transform: (_doc, ret) => transformDecimal128(ret) },
  toObject: { transform: (_doc, ret) => transformDecimal128(ret) },
})
export class Transaction {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  adminId: mongoose.Types.ObjectId;

  @Prop({
    enum: TransactionType,
    required: true,
  })
  type: TransactionType;

  @Prop({
    enum: [CreditBucket.PLAN, CreditBucket.WALLET],
    required: true,
  })
  bucket: CreditBucket;

  @Prop({
    type: mongoose.Schema.Types.Decimal128,
    required: true,
  })
  amount: mongoose.Types.Decimal128;

  @Prop({
    type: mongoose.Schema.Types.Decimal128,
    required: true,
  })
  balanceAfter: mongoose.Types.Decimal128;

  @Prop({
    required: true,
    trim: true,
  })
  description: string;

  @Prop({
    type: mongoose.Schema.Types.Mixed,
    required: false,
  })
  metadata?: Record<string, any>;
}

export const TransactionSchema = SchemaFactory.createForClass(Transaction);

TransactionSchema.index({ adminId: 1, createdAt: -1 });
TransactionSchema.index(
  { 'metadata.callLegId': 1 },
  { unique: true, sparse: true },
);

export type TransactionWithTimestamps = Transaction & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type TransactionModelFields = keyof TransactionWithTimestamps;
export type TransactionModelProjection = ProjectionFieldsOf<TransactionWithTimestamps>;
