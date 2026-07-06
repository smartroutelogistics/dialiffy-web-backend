import { PhoneNumberModelProjection } from '@/libs/schemas/phone-number.schema';

export const PHONE_NUMBERS_LIST_PROJECTION: PhoneNumberModelProjection = {
  number: true,
  country: true,
  provider: true,
  adminId: true,
  status: true,
  monthlyCost: true,
  setupCost: true,
  recordingEnabled: true,
  createdAt: true,
  updatedAt: true,
};
