import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { PlanType } from '../common/enums/plan-type.enum';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

function transformPlanDecimal(ret: any) {
  const v = ret.price;
  if (v != null && typeof v === 'object') {
    if (v.$numberDecimal !== undefined) {
      ret.price = v.$numberDecimal;
    } else if (typeof v.toString === 'function') {
      ret.price = v.toString();
    }
  }
  return ret;
}

@Schema({
  timestamps: true,
  toJSON: { transform: (_doc, ret) => transformPlanDecimal(ret) },
  toObject: { transform: (_doc, ret) => transformPlanDecimal(ret) },
})
export class Plan {
  @Prop({
    required: true,
    trim: true,
  })
  name: string;

  @Prop({
    required: true,
    trim: true,
    lowercase: true,
  })
  slug: string;

  @Prop({
    enum: PlanType,
    required: true,
    default: PlanType.STANDARD,
  })
  type: PlanType;

  @Prop({
    type: mongoose.Schema.Types.Decimal128,
    required: true,
  })
  price: mongoose.Types.Decimal128;

  @Prop({
    required: true,
  })
  maxPhoneNumbers: number;

  @Prop({
    required: true,
  })
  maxUsers: number;

  @Prop({
    default: true,
  })
  isActive: boolean;

  @Prop({
    trim: true,
    required: false,
  })
  stripePriceId?: string;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  })
  assignedAdminId?: mongoose.Types.ObjectId;
}

export const PlanSchema = SchemaFactory.createForClass(Plan);

PlanSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { type: 'STANDARD' } });
PlanSchema.index({ assignedAdminId: 1 }, { sparse: true });

export type PlanWithTimestamps = Plan & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type PlanModelFields = keyof PlanWithTimestamps;
export type PlanModelProjection = ProjectionFieldsOf<PlanWithTimestamps>;
