import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CallEvent, CallEventSchema } from '@/libs/schemas/call-event.schema';
import { CallEventsService } from './call-events.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CallEvent.name, schema: CallEventSchema },
    ]),
  ],
  providers: [CallEventsService],
  exports: [CallEventsService],
})
export class CallEventsModule {}
