import { forwardRef, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminsModule } from '@/libs/modules/admins/admins.module';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import {
  AdminRefreshToken,
  AdminRefreshTokenSchema,
} from '@/libs/schemas/refresh-token-schemas/admin.refresh-token.schema';
import {
  UserRefreshToken,
  UserRefreshTokenSchema,
} from '@/libs/schemas/refresh-token-schemas/user.refresh-token.schema';
import { UsersModule } from '@/libs/modules/users/users.module';
import { AdminRefreshTokensService } from './services/admin.refresh-tokens.service';
import { UserRefreshTokensService } from './services/user.refresh-tokens.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('jwt.refreshTokenSecret'),
        signOptions: {
          expiresIn: `${configService.getOrThrow<number>('jwt.refreshTokenExpiresIn')}s`,
        },
      }),
      inject: [ConfigService],
    }),
    MongooseModule.forFeature([
      {
        name: UserRefreshToken.name,
        schema: UserRefreshTokenSchema,
        collection: COLLECTION_NAMES.USER_REFRESH_TOKENS,
      },
      {
        name: AdminRefreshToken.name,
        schema: AdminRefreshTokenSchema,
        collection: COLLECTION_NAMES.ADMIN_REFRESH_TOKENS,
      },
    ]),
    AdminsModule,
    forwardRef(() => UsersModule),
  ],
  providers: [AdminRefreshTokensService, UserRefreshTokensService],
  exports: [AdminRefreshTokensService, UserRefreshTokensService],
})
export class RefreshTokensModule {}
