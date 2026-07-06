import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IvrConfig, IvrConfigSchema } from '@/libs/schemas/ivr-config.schema';
import { IvrConfigService } from './ivr-config.service';
import { IvrConfigController } from './ivr-config.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: IvrConfig.name, schema: IvrConfigSchema },
    ]),
  ],
  controllers: [IvrConfigController],
  providers: [IvrConfigService],
  exports: [IvrConfigService],
})
export class IvrConfigModule {}
