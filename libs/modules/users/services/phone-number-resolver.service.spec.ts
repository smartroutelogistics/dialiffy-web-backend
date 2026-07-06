import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { PhoneNumberResolverService } from './phone-number-resolver.service';
import { User } from '@/libs/schemas/user.schema';

describe('PhoneNumberResolverService', () => {
  let service: PhoneNumberResolverService;
  let userModel: { findById: jest.Mock };

  beforeEach(async () => {
    userModel = { findById: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        PhoneNumberResolverService,
        { provide: getModelToken(User.name), useValue: userModel },
      ],
    }).compile();
    service = moduleRef.get(PhoneNumberResolverService);
  });

  it('returns the user phoneNumber when assigned', async () => {
    const userId = new Types.ObjectId();
    const phoneNumberId = new Types.ObjectId();
    userModel.findById.mockReturnValue({
      lean: () => ({
        exec: () => Promise.resolve({ _id: userId, phoneNumber: phoneNumberId }),
      }),
    });
    const result = await service.resolve(userId.toString());
    expect(result.toString()).toBe(phoneNumberId.toString());
  });

  it('throws Forbidden when user has no phoneNumber', async () => {
    userModel.findById.mockReturnValue({
      lean: () => ({
        exec: () => Promise.resolve({ _id: new Types.ObjectId(), phoneNumber: null }),
      }),
    });
    await expect(
      service.resolve(new Types.ObjectId().toString()),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws Forbidden when user does not exist', async () => {
    userModel.findById.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve(null) }),
    });
    await expect(
      service.resolve(new Types.ObjectId().toString()),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
