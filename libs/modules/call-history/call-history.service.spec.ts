import { Test } from '@nestjs/testing';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { CallHistoryService } from './call-history.service';
import { CallHistory } from '@/libs/schemas/call-history.schema';
import { ContactsService } from '@/libs/modules/contacts/contacts.service';

describe('CallHistoryService.claimAnswer', () => {
  let service: CallHistoryService;
  let model: { findOneAndUpdate: jest.Mock; findById: jest.Mock };

  beforeEach(async () => {
    model = { findOneAndUpdate: jest.fn(), findById: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        CallHistoryService,
        { provide: getModelToken(CallHistory.name), useValue: model },
        { provide: ContactsService, useValue: {} },
      ],
    }).compile();
    service = moduleRef.get(CallHistoryService);
  });

  it('claims when userId is null', async () => {
    const callId = new Types.ObjectId();
    const phoneNumberId = new Types.ObjectId();
    const userId = new Types.ObjectId();
    const updated = { _id: callId, userId, phoneNumberId };
    model.findOneAndUpdate.mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(updated) }) });

    const result = await service.claimAnswer(callId.toString(), phoneNumberId, userId);

    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: callId.toString(), phoneNumberId, userId: null },
      { $set: { userId } },
      { new: true },
    );
    expect(result.userId.toString()).toBe(userId.toString());
  });

  it('throws Conflict if already claimed', async () => {
    const callId = new Types.ObjectId();
    const phoneNumberId = new Types.ObjectId();
    const userId = new Types.ObjectId();
    const otherUserId = new Types.ObjectId();
    model.findOneAndUpdate.mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(null) }) });
    model.findById.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve({ _id: callId, phoneNumberId, userId: otherUserId }) }),
    });

    await expect(
      service.claimAnswer(callId.toString(), phoneNumberId, userId),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('throws Forbidden if call belongs to a different phoneNumber', async () => {
    const callId = new Types.ObjectId();
    const phoneNumberId = new Types.ObjectId();
    const otherPhoneNumberId = new Types.ObjectId();
    const userId = new Types.ObjectId();
    model.findOneAndUpdate.mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(null) }) });
    model.findById.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve({ _id: callId, phoneNumberId: otherPhoneNumberId, userId: null }) }),
    });

    await expect(
      service.claimAnswer(callId.toString(), phoneNumberId, userId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws NotFound if call does not exist', async () => {
    model.findOneAndUpdate.mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(null) }) });
    model.findById.mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(null) }) });

    await expect(
      service.claimAnswer(new Types.ObjectId().toString(), new Types.ObjectId(), new Types.ObjectId()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
