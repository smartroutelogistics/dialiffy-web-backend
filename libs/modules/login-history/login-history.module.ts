import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import {
  LoginHistory,
  LoginHistorySchema,
} from '@/libs/schemas/login-history.schema';
import { LoginHistoryService } from './login-history.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: LoginHistory.name,
        schema: LoginHistorySchema,
        collection: COLLECTION_NAMES.LOGIN_HISTORIES,
      },
    ]),
  ],
  providers: [LoginHistoryService],
  exports: [LoginHistoryService],
})
export class LoginHistoryModule {}
