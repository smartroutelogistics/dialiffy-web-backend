import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { SubscriptionStatus } from '../common/enums/subscription-status.enum';
import { BillingMethod } from '../common/enums/billing-method.enum';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

@Schema({ timestamps: true })
export class Subscription {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  adminId: mongoose.Types.ObjectId;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan',
    required: true,
  })
  planId: mongoose.Types.ObjectId;

  @Prop({
    trim: true,
    required: false,
  })
  stripeSubscriptionId?: string;

  @Prop({
    trim: true,
    required: false,
  })
  stripeCustomerId?: string;

  @Prop({
    enum: SubscriptionStatus,
    required: true,
    default: SubscriptionStatus.ACTIVE,
  })
  status: SubscriptionStatus;

  @Prop({
    enum: BillingMethod,
    required: true,
    default: BillingMethod.STRIPE,
  })
  billingMethod: BillingMethod;

  @Prop({
    required: true,
  })
  currentPeriodStart: Date;

  @Prop({
    required: true,
  })
  currentPeriodEnd: Date;
}

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);

SubscriptionSchema.index({ adminId: 1 }, { unique: true });
SubscriptionSchema.index({ stripeSubscriptionId: 1 }, { sparse: true });

export type SubscriptionWithTimestamps = Subscription & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type SubscriptionModelFields = keyof SubscriptionWithTimestamps;
export type SubscriptionModelProjection = ProjectionFieldsOf<SubscriptionWithTimestamps>;
