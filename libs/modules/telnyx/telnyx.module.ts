import { Module } from '@nestjs/common';
import { TelnyxService } from './telnyx.service';
import { CallControlService } from './call-control.service';

@Module({
  providers: [TelnyxService, CallControlService],
  exports: [TelnyxService, CallControlService],
})
export class TelnyxModule {}
