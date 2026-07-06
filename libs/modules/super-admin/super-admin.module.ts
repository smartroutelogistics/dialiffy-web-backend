import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import { Plan, PlanSchema } from '@/libs/schemas/plan.schema';
import { UsersModule } from '@/libs/modules/users/users.module';
import { AuthModule } from '@/libs/modules/auth/auth.module';
import { BillingModule } from '@/libs/modules/billing/billing.module';
import { SuperAdminAuthService } from './super-admin-auth.service';
import { SuperAdminAuthController } from './super-admin-auth.controller';
import { SuperAdminBillingController } from './super-admin-billing.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Plan.name, schema: PlanSchema, collection: COLLECTION_NAMES.PLANS },
    ]),
    UsersModule,
    AuthModule,
    BillingModule,
  ],
  controllers: [SuperAdminAuthController, SuperAdminBillingController],
  providers: [SuperAdminAuthService],
  exports: [SuperAdminAuthService],
})
export class SuperAdminModule {}
