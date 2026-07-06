import { ClientSession, Connection, Model, QueryOptions, Types } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { SignRefreshJWTInput } from '@/libs/common/types/sign-jwt.input.type';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { AdminRefreshToken } from '@/libs/schemas/refresh-token-schemas/admin.refresh-token.schema';
import { UserRefreshToken } from '@/libs/schemas/refresh-token-schemas/user.refresh-token.schema';
import { RefreshTokenPayload, UAPayload } from '../types/refresh-token-payload.type';

export type RotateInput = UAPayload & {
  refreshTokenId: string;
  userId: string;
  refreshExpiresAt: Date;
};

export type RotateResult =
  | { type: 'rotated'; newRow: UserRefreshToken | AdminRefreshToken; refreshToken: string }
  | { type: 'grace'; existingChild: UserRefreshToken | AdminRefreshToken; refreshToken: string }
  | { type: 'theft'; lineageId: Types.ObjectId; userId: string }
  | { type: 'expired'; lineageId: Types.ObjectId; userId: string }
  | { type: 'invalid' };

export abstract class AbstractRefreshTokensService<
  T extends UserRefreshToken | AdminRefreshToken,
> {
  constructor(
    protected readonly role: UserRole,
    protected readonly jwtService: JwtService,
    protected readonly model: Model<T>,
    protected readonly connection: Connection,
    protected readonly configService: ConfigService<TAllConfig>,
  ) {}

  protected abstract validateRefreshTokenUser(userId: string): Promise<boolean>;

  async revokeRefreshToken(id: string, session?: ClientSession): Promise<void> {
    const queryOpts: QueryOptions = session ? { session } : {};
    await this.model.findByIdAndUpdate(id, { isRevoked: true }, queryOpts);
  }

  async revokeAllForUser(userId: string, session?: ClientSession): Promise<number> {
    const sessionOpts = session ? { session } : {};
    const res = await this.model.updateMany(
      { user: new Types.ObjectId(userId), isRevoked: false },
      { isRevoked: true },
      sessionOpts,
    );
    return res.modifiedCount ?? 0;
  }

  async revokeAllForUserExcept(
    userId: string,
    keepRefreshTokenId: string,
    session?: ClientSession,
  ): Promise<UserRefreshToken[] | AdminRefreshToken[]> {
    const queryOpts: QueryOptions = session ? { session } : {};
    const sessionOpts = session ? { session } : {};
    const filter = {
      user: new Types.ObjectId(userId),
      _id: { $ne: new Types.ObjectId(keepRefreshTokenId) },
      isRevoked: false,
    };
    const kicked = await this.model.find(filter, null, queryOpts).lean();
    await this.model.updateMany(filter, { isRevoked: true }, sessionOpts);
    return kicked as unknown as UserRefreshToken[] | AdminRefreshToken[];
  }

  async listActiveForUser(userId: string): Promise<(UserRefreshToken | AdminRefreshToken)[]> {
    const docs = await this.model
      .find({
        user: new Types.ObjectId(userId),
        isRevoked: false,
        expiresAt: { $gt: new Date() },
      })
      .sort({ lastActivityAt: -1 })
      .lean();
    return docs as unknown as (UserRefreshToken | AdminRefreshToken)[];
  }

  async issueInitialRefreshToken(
    payload: RefreshTokenPayload,
    session?: ClientSession,
  ): Promise<{ row: UserRefreshToken | AdminRefreshToken; refreshToken: string }> {
    const queryOpts: QueryOptions = session ? { session } : {};
    const id = new Types.ObjectId();
    const docs = await this.model.create(
      [
        {
          _id: id,
          ...payload,
          parentTokenId: null,
          lineageId: id,
          rotatedAt: null,
          lastActivityAt: new Date(),
        },
      ],
      queryOpts,
    );
    const row = docs[0];
    const refreshToken = this.jwtService.sign({
      sub: id.toString(),
      userId: payload.user.toString(),
      role: this.role,
      lineageId: id.toString(),
    } satisfies SignRefreshJWTInput);
    return { row, refreshToken };
  }

  async rotate(input: RotateInput): Promise<RotateResult> {
    const isUser = await this.validateRefreshTokenUser(input.userId);
    if (!isUser) return { type: 'invalid' };

    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      const row = await this.model
        .findById(input.refreshTokenId)
        .session(session);
      if (!row) {
        await session.abortTransaction();
        return { type: 'invalid' };
      }

      if (row.isRevoked) {
        const graceMs = this.configService.getOrThrow('auth', {
          infer: true,
        }).refreshGraceWindowMs;
        const rotatedAt = row.rotatedAt;
        const inGrace =
          rotatedAt && Date.now() - rotatedAt.getTime() <= graceMs;
        if (inGrace) {
          const child = await this.model
            .findOne({ parentTokenId: row._id })
            .session(session);
          if (child) {
            const refreshToken = this.jwtService.sign({
              sub: child._id.toString(),
              userId: input.userId,
              role: this.role,
              lineageId: child.lineageId.toString(),
            } satisfies SignRefreshJWTInput);
            await session.commitTransaction();
            return { type: 'grace', existingChild: child, refreshToken };
          }
        }
        await this.model.updateMany(
          { lineageId: row.lineageId, isRevoked: false },
          { isRevoked: true },
          { session },
        );
        await session.commitTransaction();
        return { type: 'theft', lineageId: row.lineageId, userId: input.userId };
      }

      if (new Date() > row.absoluteExpiresAt) {
        await session.commitTransaction();
        return { type: 'expired', lineageId: row.lineageId, userId: input.userId };
      }

      const now = new Date();
      row.isRevoked = true;
      row.rotatedAt = now;
      await row.save({ session });

      const newId = new Types.ObjectId();
      const newDocs = await this.model.create(
        [
          {
            _id: newId,
            user: row.user,
            parentTokenId: row._id,
            lineageId: row.lineageId,
            absoluteExpiresAt: row.absoluteExpiresAt,
            expiresAt: input.refreshExpiresAt,
            ipAddress: input.ipAddress,
            userAgent: input.userAgent,
            browser: input.browser,
            os: input.os,
            lastActivityAt: now,
            isRevoked: false,
            rotatedAt: null,
          },
        ],
        { session },
      );
      const newRow = newDocs[0];

      const refreshToken = this.jwtService.sign({
        sub: newRow._id.toString(),
        userId: input.userId,
        role: this.role,
        lineageId: newRow.lineageId.toString(),
      } satisfies SignRefreshJWTInput);

      await session.commitTransaction();
      return { type: 'rotated', newRow, refreshToken };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async legacyRegenerateRefreshToken(
    oldRefreshTokenId: string,
    payload: RefreshTokenPayload,
  ): Promise<string> {
    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      const id = new Types.ObjectId();
      await this.model.create(
        [
          {
            _id: id,
            ...payload,
            parentTokenId: null,
            lineageId: id,
            rotatedAt: null,
            lastActivityAt: new Date(),
          },
        ],
        { session },
      );
      await this.revokeRefreshToken(oldRefreshTokenId, session);
      await session.commitTransaction();
      return this.jwtService.sign({
        sub: id.toString(),
        userId: payload.user.toString(),
        role: this.role,
        lineageId: id.toString(),
      } satisfies SignRefreshJWTInput);
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async legacyIssueRefreshToken(
    payload: RefreshTokenPayload,
  ): Promise<string> {
    const id = new Types.ObjectId();
    await this.model.create({
      _id: id,
      ...payload,
      parentTokenId: null,
      lineageId: id,
      rotatedAt: null,
      lastActivityAt: new Date(),
    });
    return this.jwtService.sign({
      sub: id.toString(),
      userId: payload.user.toString(),
      role: this.role,
      lineageId: id.toString(),
    } satisfies SignRefreshJWTInput);
  }
}
