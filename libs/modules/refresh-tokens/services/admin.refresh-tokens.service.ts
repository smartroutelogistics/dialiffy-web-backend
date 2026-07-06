import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { AdminsService } from '@/libs/modules/admins/admins.service';
import { TAllConfig } from '@/libs/common/configs/env/config-types';
import { UserRole } from '@/libs/common/enums/user-role.enum';
import { AdminRefreshToken } from '@/libs/schemas/refresh-token-schemas/admin.refresh-token.schema';
import { AbstractRefreshTokensService } from './abstract.refresh-tokens.service';

@Injectable()
export class AdminRefreshTokensService extends AbstractRefreshTokensService<AdminRefreshToken> {
  constructor(
    protected readonly jwtService: JwtService,
    @InjectModel(AdminRefreshToken.name)
    protected readonly model: Model<AdminRefreshToken>,
    @InjectConnection() protected readonly connection: Connection,
    protected readonly configService: ConfigService<TAllConfig>,
    private readonly adminService: AdminsService,
  ) {
    super(UserRole.ADMIN, jwtService, model, connection, configService);
  }

  protected validateRefreshTokenUser(userId: string): Promise<boolean> {
    return this.adminService.validateAdminId(userId);
  }
}
