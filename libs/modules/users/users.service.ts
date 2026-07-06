import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { UserRefreshTokensService } from '@/libs/modules/refresh-tokens/services/user.refresh-tokens.service';
import { LoginHistoryService } from '@/libs/modules/login-history/login-history.service';
import { LoginHistoryEvent } from '@/libs/common/enums/login-history-event.enum';
import { UAPayload } from '@/libs/modules/refresh-tokens/types/refresh-token-payload.type';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { plainToClass } from 'class-transformer';
import { ClientSession, Connection, Model, QueryOptions, RootFilterQuery, Types } from 'mongoose';
import {
  DEFAULT_QUERY_LIMIT,
  DEFAULT_QUERY_PAGE,
} from '@/libs/common/dtos/query.dto';
import { SortDirection } from '@/libs/common/enums/sort-direction.enum';
import { UserStatus } from '@/libs/common/enums/user-status.enum';
import { AuthProvider } from '@/libs/common/enums/auth-provider.enum';
import {
  hashPassword,
  isPasswordMatch,
} from '@/libs/common/helpers/crypto/bcrypt.helper';
import { ThrowableOptions } from '@/libs/common/types/throwable-opts';
import { ValidationErrorMessage } from '@/libs/common/types/validation-error-message.type';
import { getKeywordFilter } from '@/libs/common/utils/get-keyword-filter';
import { GetUsersQueryDto } from './dtos/get-users.query.dto';
import { UpdateUserDtoByAdmin } from './dtos/update-user-by-admin.dto';
import { USER_DETAILS_PROJECTION } from './projections/user-details.projection';
import { USER_PROFILE_PROJECTION } from './projections/user-profile.projection';
import { USERS_LIST_PROJECTION } from './projections/users-list.projection';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';
import {
  User,
  UserModelFields,
  UserWithTimestamps,
} from '@/libs/schemas/user.schema';
import { Subscription } from '@/libs/schemas/subscription.schema';
import { Plan } from '@/libs/schemas/plan.schema';
import { SubscriptionStatus } from '@/libs/common/enums/subscription-status.enum';
import { AuthErrors } from '../auth/enums/auth.errors.enum';
import { RegisterUserDto } from '../auth/dtos/register-user.dto';
import { UserProfileSerializer } from '../auth/serializers/user-profile.serializer';
import { CreateSubUserDto } from './dtos/create-sub-user.dto';
import { UserRole } from '@/libs/common/enums/user-role.enum';

export interface OAuthUserData {
  email: string;
  firstName: string;
  lastName: string;
  providerId: string;
  profilePicture?: string;
  authProvider: AuthProvider;
}

@Injectable()
export class UsersService {
  private defaultQueryPage = DEFAULT_QUERY_PAGE;
  private defaultQueryLimit = DEFAULT_QUERY_LIMIT;
  private keywordFilterFields: UserModelFields[] = ['email'];
  private sortableFields: UserModelFields[] = [
    'createdAt',
    'updatedAt',
    'email',
    'firstName',
    'lastName',
    'isEmailVerified',
  ];
  private defaultSortField: UserModelFields = 'createdAt';
  private defaultSortDirection = SortDirection.DESCENDING;

  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(Subscription.name) private subscriptionModel: Model<Subscription>,
    @InjectModel(Plan.name) private planModel: Model<Plan>,
    @InjectConnection() private readonly connection: Connection,
    private readonly logger: LoggerService,
    @Inject(forwardRef(() => UserRefreshTokensService))
    private readonly userRefreshTokenService: UserRefreshTokensService,
    private readonly loginHistoryService: LoginHistoryService,
  ) {}

  private serializeUserProfile(user: Partial<User>) {
    return plainToClass(UserProfileSerializer, user, {
      excludeExtraneousValues: true,
    });
  }

  validateSortByField(sortBy: string) {
    if (!sortBy) return;
    if (!this.sortableFields.includes(sortBy as UserModelFields)) {
      const validationErrorObj: ValidationErrorMessage = {
        property: 'sortBy',
        message: `sortBy must be one of the following values: ${this.sortableFields.join(
          ', ',
        )}`,
      };
      throw new UnprocessableEntityException([validationErrorObj]);
    }
  }

  getSubUsers(adminId: string, query: GetUsersQueryDto) {
    const {
      keyword,
      gender,
      page = this.defaultQueryPage,
      limit = this.defaultQueryLimit,
      sortBy = this.defaultSortField,
      sortDirection = this.defaultSortDirection,
    } = query;
    this.validateSortByField(sortBy);
    const skip = (page - 1) * limit;
    let filter: RootFilterQuery<User> = {
      parentAdmin: new Types.ObjectId(adminId),
      role: UserRole.USER,
    };
    if (gender) {
      filter.gender = gender;
    }
    const keywordFilter = getKeywordFilter<UserWithTimestamps>(
      keyword,
      this.keywordFilterFields,
    );
    filter = {
      ...filter,
      ...keywordFilter,
    };
    return this.userModel
      .find(filter, USERS_LIST_PROJECTION, {
        skip,
        limit,
      })
      .populate({ path: 'phoneNumber', select: 'number country status' })
      .sort({
        [sortBy]: sortDirection,
      });
  }

  async getSubUserById(adminId: string, id: string) {
    const user = await this.userModel.findOne(
      {
        _id: id,
        parentAdmin: new Types.ObjectId(adminId),
      },
      USER_DETAILS_PROJECTION,
    );
    if (!user) {
      throw new NotFoundException({
        message: 'User not found or does not belong to your account',
      });
    }
    return user;
  }

  /* currently being used by the jwt.strategy validate() method */
  async validateUserId(id: string): Promise<Partial<User>> {
    const user = await this.userModel
      .findById(id, { _id: true, status: true, isEmailVerified: true })
      .lean();
    if (!user) {
      throw new UnauthorizedException({
        statusCode: 401,
        message: 'Invalid credential',
      });
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException({
        statusCode: 401,
        message: 'Account not active. Current status: ' + user.status,
      });
    }
    return user;
  }

  async findByEmail(email: string) {
    return this.userModel.findOne({ email }).lean();
  }

  async findOne(query: RootFilterQuery<User>) {
    return this.userModel.findOne(query);
  }

  async getUserProfile(id: string) {
    const userData = await this.userModel
      .findById(id, USER_PROFILE_PROJECTION)
      .populate({
        path: 'phoneNumber',
        populate: {
          path: 'sip_connection',
        },
      })
      .lean();
    return this.serializeUserProfile(userData);
  }

  private async isEmailUnique(
    email: string,
    userId?: string,
    opts: ThrowableOptions = { shouldThrow: true },
  ): Promise<boolean> {
    const user = await this.userModel.findOne({
      email,
      ...(userId && { _id: { $ne: userId } }),
    });
    const result = !user;
    if (!result && opts.shouldThrow) {
      throw new BadRequestException({
        message: 'Email already in use',
      });
    }
    return result;
  }

 async registerWithOutVerification(userData: RegisterUserDto) {
  const { email } = userData;

  const existingUser = await this.findByEmail(email);

  if (existingUser) {
    // If user exists → login directly
    return this.serializeUserProfile(existingUser);
  }

  const { password, confirmPassword } = userData;

  if (password !== confirmPassword) {
    throw new BadRequestException({
      message: 'Passwords do not match',
    });
  }

  const userInstance = new this.userModel({
    firstName: userData.firstName,
    lastName: userData.lastName,
    email: userData.email,
    password: hashPassword(password),
    role: UserRole.ADMIN,
  });

  const savedUser = await userInstance.save();

  return this.serializeUserProfile(savedUser);
}

  async register(userData: RegisterUserDto) {
    const { email } = userData;
    const isUser = await this.findByEmail(email);
    if (isUser) {
      if (!isUser.isEmailVerified) {
        return {
          message:
            'Your email has not been verified yet. Please check your inbox.',
          type: AuthErrors.USER_ALREADY_VERIFIED,
          id: isUser._id,
          role: isUser.role,
        };
      }
      throw new BadRequestException({
        message: 'Email already in use',
      });
    }
    const { password, confirmPassword } = userData;

    if (password !== confirmPassword) {
      throw new BadRequestException({
        message: 'Passwords do not match',
      });
    }
    const userInstance = new this.userModel({
      firstName: userData.firstName,
      lastName: userData.lastName,
      email: userData.email,
      password: hashPassword(password),
      role: UserRole.ADMIN,
    });

    const savedUser = await userInstance.save();

    return this.serializeUserProfile(savedUser);
  }


  async createSubUser(adminId: string, userData: CreateSubUserDto) {
    const { email, password } = userData;

    const subscription = await this.subscriptionModel
      .findOne({
        adminId: new Types.ObjectId(adminId),
        status: SubscriptionStatus.ACTIVE,
      })
      .populate<{ planId: Plan }>('planId');

    if (!subscription) {
      throw new BadRequestException({
        message: 'You must have an active subscription to create users',
      });
    }

    const plan = subscription.planId as unknown as Plan;
    const currentUserCount = await this.userModel.countDocuments({
      parentAdmin: new Types.ObjectId(adminId),
    });

    if (currentUserCount >= plan.maxUsers) {
      throw new BadRequestException({
        message: `You have reached the maximum number of users for your plan (${plan.maxUsers}). Current: ${currentUserCount}`,
      });
    }

    const existingUser = await this.findByEmail(email);
    if (existingUser) {
      throw new BadRequestException({
        message: 'Email already in use',
      });
    }

    const userInstance = new this.userModel({
      firstName: userData.firstName,
      lastName: userData.lastName,
      email,
      password: hashPassword(password),
      role: UserRole.USER,
      parentAdmin: new Types.ObjectId(adminId),
      isEmailVerified: true,
    });

    const savedUser = await userInstance.save();
    return this.serializeUserProfile(savedUser);
  }

  async updatePassword(
    userId: string,
    password: string,
    options: {
      keepRefreshTokenId?: string;
      actorUserId?: string;
      uaPayload?: UAPayload;
      channel?: 'web' | 'mobile';
    } = {},
  ) {
    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      await this.userModel
        .findByIdAndUpdate(
          userId,
          { password: hashPassword(password) },
          { new: true, lean: true, projection: { _id: 1 } },
        )
        .session(session);

      let kicked: { _id: unknown; lineageId: unknown }[] = [];
      if (options.keepRefreshTokenId) {
        kicked = (await this.userRefreshTokenService.revokeAllForUserExcept(
          userId,
          options.keepRefreshTokenId,
          session,
        )) as unknown as { _id: unknown; lineageId: unknown }[];
      } else {
        const all = await this.userRefreshTokenService.listActiveForUser(userId);
        await this.userRefreshTokenService.revokeAllForUser(userId, session);
        kicked = all as unknown as { _id: unknown; lineageId: unknown }[];
      }

      await this.bumpTokenVersion(userId, session);

      const ua = options.uaPayload ?? { ipAddress: 'unknown', userAgent: 'unknown' };
      const channel = options.channel ?? 'web';
      for (const row of kicked) {
        await this.loginHistoryService.log({
          userId,
          actorUserId: options.actorUserId,
          refreshTokenId: row._id as string,
          lineageId: row.lineageId as string,
          eventType: LoginHistoryEvent.FORCED_LOGOUT_PASSWORD_CHANGE,
          ipAddress: ua.ipAddress ?? 'unknown',
          userAgent: ua.userAgent ?? 'unknown',
          browser: ua.browser,
          os: ua.os,
          channel,
          success: true,
        });
      }

      await session.commitTransaction();
      return this.serializeUserProfile(await this.userModel.findById(userId).lean());
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async validateUserLoginDetails(email: string, inputPassword: string) {
    const user = await this.findByEmail(email);
    if (!user) {
      throw new UnprocessableEntityException({
        type: 'NOT_EXISTS',
        message: 'User with this email does not exist.',
      });
    }

    const { password: originalPassword } = user;
    if (!isPasswordMatch(inputPassword, originalPassword)) {
      throw new UnprocessableEntityException({
        message: 'Your password is invalid',
        type: 'INVALID_PASSWORD',
      });
    }

    //if email not verified
    if (!user.isEmailVerified) {
      throw new UnprocessableEntityException({
        message:
          'Your email is not verified.Please check your inbox and click on the verification link',
        type: 'NOT_VERIFIED',
      });
    }
    return user;
  }

  async update(id: string, userData: UpdateUserDtoByAdmin) {
    const user = await this.userModel.findById(id);
    if (!user)
      throw new NotFoundException({
        message: 'There are no users with the provided ID',
      });

    const updatedUser = await this.userModel.findByIdAndUpdate(id, userData, {
      new: true,
      projection: USER_PROFILE_PROJECTION,
    });

    if (!updatedUser) {
      throw new NotFoundException({
        message: 'There are no users with the provided ID',
      });
    }
    return plainToClass(UserProfileSerializer, updatedUser, {
      excludeExtraneousValues: true,
    });
  }

  async updateSubUser(adminId: string, id: string, userData: UpdateUserDtoByAdmin) {
    const user = await this.userModel.findOne({
      _id: id,
      parentAdmin: new Types.ObjectId(adminId),
    });
    if (!user) {
      throw new NotFoundException({
        message: 'User not found or does not belong to your account',
      });
    }

    const updatedUser = await this.userModel.findByIdAndUpdate(id, userData, {
      new: true,
      projection: USER_PROFILE_PROJECTION,
    });

    return plainToClass(UserProfileSerializer, updatedUser, {
      excludeExtraneousValues: true,
    });
  }

  async deleteSubUser(
    adminId: string,
    id: string,
    actorUserId?: string,
    uaPayload?: UAPayload,
    channel: 'web' | 'mobile' = 'web',
  ) {
    const user = await this.userModel.findOne({
      _id: id,
      parentAdmin: new Types.ObjectId(adminId),
    });
    if (!user) {
      throw new NotFoundException({
        message: 'User not found or does not belong to your account',
      });
    }
    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      await this.forceLogoutUser(
        id,
        actorUserId ?? adminId,
        LoginHistoryEvent.FORCED_LOGOUT_DELETION,
        uaPayload ?? { ipAddress: 'unknown', userAgent: 'unknown' },
        channel,
        session,
      );
      await this.userModel.deleteOne({ _id: id }).session(session);
      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async delete(id: string, actorUserId?: string, uaPayload?: UAPayload, channel: 'web' | 'mobile' = 'web') {
    const user = await this.userModel.findById(id);
    if (!user)
      throw new NotFoundException({
        message: 'There are no users with the provided ID',
      });
    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      await this.forceLogoutUser(
        id,
        actorUserId,
        LoginHistoryEvent.FORCED_LOGOUT_DELETION,
        uaPayload ?? { ipAddress: 'unknown', userAgent: 'unknown' },
        channel,
        session,
      );
      await this.userModel.deleteOne({ _id: id }).session(session);
      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async validateOldPassword(userId: string, oldPassword: string) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException({
        message: 'There are no users with the provided ID',
      });
    }
    if (!isPasswordMatch(oldPassword, user.password)) {
      throw new UnprocessableEntityException({
        message: 'Your old password is invalid',
        type: AuthErrors.INVALID_PASSWORD,
      });
    }
    return true;
  }

  async findOrCreateOAuthUser(oauthData: OAuthUserData) {
    const { email, firstName, lastName, providerId, profilePicture, authProvider } = oauthData;

    // First try to find user by email
    let user = await this.userModel.findOne({ email });

    if (user) {
      // User exists - update OAuth info if needed
      if (!user.providerId || user.authProvider === AuthProvider.LOCAL) {
        user = await this.userModel.findByIdAndUpdate(
          user._id,
          {
            authProvider,
            providerId,
            profilePicture: profilePicture || user.profilePicture,
            isEmailVerified: true, // OAuth users are considered verified
          },
          { new: true },
        );
      }
      return this.serializeUserProfile(user);
    }

    // Create new OAuth user
    const newUser = new this.userModel({
      email,
      firstName,
      lastName,
      authProvider,
      providerId,
      profilePicture,
      isEmailVerified: true, // OAuth users are considered verified
      role: UserRole.ADMIN,
    });

    const savedUser = await newUser.save();
    return this.serializeUserProfile(savedUser);
  }

  async findByProviderId(providerId: string, authProvider: AuthProvider) {
    return this.userModel.findOne({ providerId, authProvider }).lean();
  }

  async getTokenVersion(userId: string): Promise<number | null> {
    const user = await this.userModel
      .findById(userId, { tokenVersion: 1 })
      .lean();
    if (!user) return null;
    return user.tokenVersion ?? 0;
  }

  async bumpTokenVersion(userId: string, session?: ClientSession): Promise<number> {
    const opts: QueryOptions = session ? { session, new: true } : { new: true };
    const updated = await this.userModel.findByIdAndUpdate(
      userId,
      { $inc: { tokenVersion: 1 } },
      { ...opts, projection: { tokenVersion: 1 } },
    );
    return updated?.tokenVersion ?? 0;
  }

  async forceLogoutUser(
    targetUserId: string,
    actorUserId: string | undefined,
    reason: LoginHistoryEvent,
    uaPayload: UAPayload,
    channel: 'web' | 'mobile',
    session?: ClientSession,
  ): Promise<void> {
    await this.userRefreshTokenService.revokeAllForUser(targetUserId, session);
    await this.bumpTokenVersion(targetUserId, session);
    await this.loginHistoryService.log({
      userId: targetUserId,
      actorUserId,
      eventType: reason,
      ipAddress: uaPayload.ipAddress ?? 'unknown',
      userAgent: uaPayload.userAgent ?? 'unknown',
      browser: uaPayload.browser,
      os: uaPayload.os,
      channel,
      success: true,
    });
  }
}
