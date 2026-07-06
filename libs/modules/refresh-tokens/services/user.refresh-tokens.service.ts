import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { UserRefreshToken } from '@/libs/schemas/refresh-token-schemas/user.refresh-token.schema';
import { UsersService } from '@/libs/modules/users/users.service';
import { AbstractRefreshTokensService } from './abstract.refresh-tokens.service';

@Injectable()
export class UserRefreshTokensService extends AbstractRefreshTokensService<UserRefreshToken> {
  constructor(
    protected readonly jwtService: JwtService,
    @InjectModel(UserRefreshToken.name)
    protected readonly model: Model<UserRefreshToken>,
    @InjectConnection() protected readonly connection: Connection,
    protected readonly configService: ConfigService<TAllConfig>,
    @Inject(forwardRef(() => UsersService))
    private readonly userService: UsersService,
  ) {
    super(UserRole.USER, jwtService, model, connection, configService);
  }

  protected async validateRefreshTokenUser(userId: string): Promise<boolean> {
    const isUser = await this.userService.validateUserId(userId);
    return !!isUser;
  }
}
