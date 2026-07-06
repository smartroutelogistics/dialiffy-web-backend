import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User } from '@/libs/schemas/user.schema';

@Injectable()
export class PhoneNumberResolverService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) {}

  async resolve(userId: string | Types.ObjectId): Promise<Types.ObjectId> {
    const user = await this.userModel.findById(userId).lean().exec();
    if (!user || !user.phoneNumber) {
      throw new ForbiddenException('No phone number assigned');
    }
    return new Types.ObjectId(user.phoneNumber.toString());
  }
}
