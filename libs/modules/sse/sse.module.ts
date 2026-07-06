import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { SseService } from './sse.service';
import { SseController } from './sse.controller';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { PhoneNumber, PhoneNumberSchema } from '@/libs/schemas/phone-number.schema';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('jwt.secret'),
      }),
      inject: [ConfigService],
    }),
    MongooseModule.forFeature([
      {
        name: User.name,
        schema: UserSchema,
        collection: COLLECTION_NAMES.USERS,
      },
      {
        name: PhoneNumber.name,
        schema: PhoneNumberSchema,
        collection: COLLECTION_NAMES.PHONE_NUMBERS,
      },
    ]),
  ],
  controllers: [SseController],
  providers: [SseService],
  exports: [SseService],
})
export class SseModule {}
