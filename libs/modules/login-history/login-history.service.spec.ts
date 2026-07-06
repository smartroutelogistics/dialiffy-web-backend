import { Test } from '@nestjs/testing';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  LoginHistory,
  LoginHistorySchema,
} from '@/libs/schemas/login-history.schema';
import { LoginHistoryEvent } from '@/libs/common/enums/login-history-event.enum';
import { LoginHistoryService } from './login-history.service';

describe('LoginHistoryService', () => {
  let mongo: MongoMemoryServer;
  let service: LoginHistoryService;
  let model: Model<LoginHistory>;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongo.getUri()),
        MongooseModule.forFeature([
          { name: LoginHistory.name, schema: LoginHistorySchema },
        ]),
      ],
      providers: [LoginHistoryService],
    }).compile();
    service = moduleRef.get(LoginHistoryService);
    model = moduleRef.get(getModelToken(LoginHistory.name));
  });

  afterAll(async () => {
    await mongo.stop();
  });

  afterEach(async () => {
    await model.deleteMany({});
  });

  it('writes a LOGIN row', async () => {
    const userId = new Types.ObjectId();
    await service.log({
      userId,
      eventType: LoginHistoryEvent.LOGIN,
      ipAddress: '1.2.3.4',
      userAgent: 'jest',
      channel: 'web',
      success: true,
    });
    const rows = await model.find({}).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0].eventType).toBe(LoginHistoryEvent.LOGIN);
    expect(rows[0].userId.toString()).toBe(userId.toString());
  });

  it('lists rows newest first with cursor pagination', async () => {
    const userId = new Types.ObjectId();
    for (let i = 0; i < 5; i++) {
      await service.log({
        userId,
        eventType: LoginHistoryEvent.LOGIN,
        ipAddress: `1.2.3.${i}`,
        userAgent: 'jest',
        channel: 'web',
        success: true,
      });
    }
    const page1 = await service.listForUser(userId.toString(), { limit: 2 });
    expect(page1).toHaveLength(2);
    const page2 = await service.listForUser(userId.toString(), {
      limit: 2,
      before: page1[1]._id.toString(),
    });
    expect(page2).toHaveLength(2);
    expect(page2[0]._id.toString()).not.toBe(page1[0]._id.toString());
    expect(page2[0]._id.toString() < page1[1]._id.toString()).toBe(true);
  });
});
