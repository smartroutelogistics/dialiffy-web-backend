import {
  DynamicModule,
  forwardRef,
  Module,
  ModuleMetadata,
} from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import { ClientUsersController } from './controllers/client-users.controller';
import { UsersService } from './users.service';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { Subscription, SubscriptionSchema } from '@/libs/schemas/subscription.schema';
import { Plan, PlanSchema } from '@/libs/schemas/plan.schema';
import { RestClientUsersController } from './controllers/rest-users.controller';
import { TAppNames } from '@/libs/common/types/app-names.type';
import { CloudinaryModule } from '@/libs/common/modules/cloudinary/cloudinary.module';
import { RefreshTokensModule } from '@/libs/modules/refresh-tokens/refresh-tokens.module';
import { LoginHistoryModule } from '@/libs/modules/login-history/login-history.module';
import { PhoneNumberResolverService } from './services/phone-number-resolver.service';

const moduleMetadata: ModuleMetadata = {
  imports: [
    MongooseModule.forFeature([
      {
        name: User.name,
        schema: UserSchema,
        collection: COLLECTION_NAMES.USERS,
      },
      {
        name: Subscription.name,
        schema: SubscriptionSchema,
        collection: COLLECTION_NAMES.SUBSCRIPTIONS,
      },
      {
        name: Plan.name,
        schema: PlanSchema,
        collection: COLLECTION_NAMES.PLANS,
      },
    ]),
    CloudinaryModule,
    forwardRef(() => RefreshTokensModule),
    LoginHistoryModule,
  ],
  providers: [UsersService, PhoneNumberResolverService],
  exports: [UsersService, PhoneNumberResolverService],
};

const controllerMap = {
  client: ClientUsersController,
  'rest-api': RestClientUsersController,
};

@Module(moduleMetadata)
export class UsersModule {
  static register(app: TAppNames): DynamicModule {
    return {
      module: UsersModule,
      ...moduleMetadata,
      controllers: [controllerMap[app]],
    };
  }
}
