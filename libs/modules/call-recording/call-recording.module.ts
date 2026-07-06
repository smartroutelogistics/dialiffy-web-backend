import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import {
  CallRecording,
  CallRecordingSchema,
} from '@/libs/schemas/call-recording.schema';
import { CloudinaryModule } from '@/libs/common/modules/cloudinary/cloudinary.module';
import { CallRecordingService } from './call-recording.service';
import { CallRecordingController } from './call-recording.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: CallRecording.name,
        schema: CallRecordingSchema,
        collection: COLLECTION_NAMES.CALL_RECORDINGS,
      },
    ]),
    CloudinaryModule,
  ],
  controllers: [CallRecordingController],
  providers: [CallRecordingService],
  exports: [CallRecordingService],
})
export class CallRecordingModule {}
