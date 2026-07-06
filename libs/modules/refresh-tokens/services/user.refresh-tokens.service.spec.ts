import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import {
  UserRefreshToken,
  UserRefreshTokenSchema,
} from '@/libs/schemas/refresh-token-schemas/user.refresh-token.schema';
import { UsersService } from '@/libs/modules/users/users.service';
import { UserRefreshTokensService } from './user.refresh-tokens.service';

describe('UserRefreshTokensService.rotate', () => {
  let mongo: MongoMemoryReplSet;
  let service: UserRefreshTokensService;
  let model: Model<UserRefreshToken>;
  let usersService: { validateUserId: jest.Mock };

  beforeAll(async () => {
    jest.setTimeout(60_000);
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    usersService = { validateUserId: jest.fn().mockResolvedValue(true) };

    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongo.getUri()),
        MongooseModule.forFeature([
          { name: UserRefreshToken.name, schema: UserRefreshTokenSchema },
        ]),
      ],
      providers: [
        UserRefreshTokensService,
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('signed.jwt.token') },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'auth') return { refreshGraceWindowMs: 10000, absoluteCapDays: 30 };
              return undefined;
            }),
            getOrThrow: jest.fn((key: string) => {
              if (key === 'auth') return { refreshGraceWindowMs: 10000, absoluteCapDays: 30 };
              throw new Error(`unexpected key ${key}`);
            }),
          },
        },
        { provide: UsersService, useValue: usersService },
      ],
    }).compile();
    service = moduleRef.get(UserRefreshTokensService);
    model = moduleRef.get(getModelToken(UserRefreshToken.name));
    await model.syncIndexes();
  });

  afterAll(async () => {
    await mongo.stop();
  });

  afterEach(async () => {
    await model.deleteMany({});
  });

  const userId = new Types.ObjectId();

  async function seedInitialRow(overrides: Partial<UserRefreshToken> = {}) {
    const id = new Types.ObjectId();
    const row = await model.create({
      _id: id,
      user: userId,
      parentTokenId: null,
      lineageId: id,
      absoluteExpiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      isRevoked: false,
      lastActivityAt: new Date(),
      rotatedAt: null,
      ...overrides,
    });
    return row;
  }

  it('rotates happy path', async () => {
    const row = await seedInitialRow();
    const result = await service.rotate({
      refreshTokenId: row._id.toString(),
      userId: userId.toString(),
      refreshExpiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      ipAddress: '1.1.1.1',
      userAgent: 'jest',
    });
    expect(result.type).toBe('rotated');
    const oldAfter = await model.findById(row._id).lean();
    expect(oldAfter?.isRevoked).toBe(true);
    expect(oldAfter?.rotatedAt).toBeTruthy();
    if (result.type === 'rotated') {
      expect(result.newRow.parentTokenId?.toString()).toBe(row._id.toString());
      expect(result.newRow.lineageId.toString()).toBe(row.lineageId.toString());
      expect(result.newRow.absoluteExpiresAt.getTime()).toBe(
        row.absoluteExpiresAt.getTime(),
      );
    }
  });

  it('returns grace when reused within window', async () => {
    const row = await seedInitialRow();
    const first = await service.rotate({
      refreshTokenId: row._id.toString(),
      userId: userId.toString(),
      refreshExpiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      ipAddress: '1.1.1.1',
      userAgent: 'jest',
    });
    expect(first.type).toBe('rotated');
    const second = await service.rotate({
      refreshTokenId: row._id.toString(),
      userId: userId.toString(),
      refreshExpiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      ipAddress: '1.1.1.1',
      userAgent: 'jest',
    });
    expect(second.type).toBe('grace');
  });

  it('detects theft outside grace window', async () => {
    const row = await seedInitialRow({
      isRevoked: true,
      rotatedAt: new Date(Date.now() - 60_000),
    });
    const result = await service.rotate({
      refreshTokenId: row._id.toString(),
      userId: userId.toString(),
      refreshExpiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      ipAddress: '1.1.1.1',
      userAgent: 'jest',
    });
    expect(result.type).toBe('theft');
  });

  it('returns expired when past absoluteExpiresAt', async () => {
    const row = await seedInitialRow({
      absoluteExpiresAt: new Date(Date.now() - 1000),
    });
    const result = await service.rotate({
      refreshTokenId: row._id.toString(),
      userId: userId.toString(),
      refreshExpiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      ipAddress: '1.1.1.1',
      userAgent: 'jest',
    });
    expect(result.type).toBe('expired');
  });

  it('returns invalid when row missing', async () => {
    const result = await service.rotate({
      refreshTokenId: new Types.ObjectId().toString(),
      userId: userId.toString(),
      refreshExpiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      ipAddress: '1.1.1.1',
      userAgent: 'jest',
    });
    expect(result.type).toBe('invalid');
  });
});
