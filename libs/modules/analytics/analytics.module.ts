import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import {
  CallHistory,
  CallHistorySchema,
} from '@/libs/schemas/call-history.schema';
import { Message, MessageSchema } from '@/libs/schemas/message.schema';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: CallHistory.name,
        schema: CallHistorySchema,
        collection: COLLECTION_NAMES.CALL_HISTORY,
      },
      {
        name: Message.name,
        schema: MessageSchema,
        collection: COLLECTION_NAMES.MESSAGES,
      },
      {
        name: User.name,
        schema: UserSchema,
        collection: COLLECTION_NAMES.USERS,
      },
    ]),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
