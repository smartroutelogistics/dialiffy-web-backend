import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Contact, ContactSchema } from '@/libs/schemas/contact.schema';
import { User, UserSchema } from '@/libs/schemas/user.schema';
import { COLLECTION_NAMES } from '@/libs/schemas/consts';
import { ContactsService } from './contacts.service';
import { ContactsController } from './contacts.controller';
import { UsersModule } from '@/libs/modules/users/users.module';
import { PhoneNumbersModule } from '@/libs/modules/phone-numbers/phone-numbers.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Contact.name,
        schema: ContactSchema,
        collection: COLLECTION_NAMES.CONTACTS,
      },
      {
        name: User.name,
        schema: UserSchema,
      },
    ]),
    UsersModule,
    PhoneNumbersModule,
  ],
  controllers: [ContactsController],
  providers: [ContactsService],
  exports: [ContactsService],
})
export class ContactsModule {}
