import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { ProjectionFieldsOf } from '../common/types/projection-fields-of';

@Schema({ timestamps: true })
export class PaymentMethod {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  adminId: mongoose.Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
  })
  stripePaymentMethodId: string;

  @Prop({
    required: true,
    trim: true,
  })
  brand: string;

  @Prop({
    required: true,
    trim: true,
  })
  last4: string;

  @Prop({
    required: true,
  })
  expMonth: number;

  @Prop({
    required: true,
  })
  expYear: number;

  @Prop({
    default: false,
  })
  isDefault: boolean;
}

export const PaymentMethodSchema = SchemaFactory.createForClass(PaymentMethod);

PaymentMethodSchema.index({ stripePaymentMethodId: 1 }, { unique: true });

export type PaymentMethodWithTimestamps = PaymentMethod & {
  _id: string | mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type PaymentMethodModelFields = keyof PaymentMethodWithTimestamps;
export type PaymentMethodModelProjection = ProjectionFieldsOf<PaymentMethodWithTimestamps>;
