import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { plainToClass } from 'class-transformer';
import { Model } from 'mongoose';
import { AdminStatus } from '@/libs/common/enums/user-status.enum';
import { isPasswordMatch } from '@/libs/common/helpers/crypto/bcrypt.helper';
import { Admin } from '@/libs/schemas/admin.schema';
import { ADMIN_PROFILE_PROJECTION } from './projections/admin-profile.projection';
import { AdminProfileSerializer } from '../auth/serializers/admin-profile.serializer';

@Injectable()
export class AdminsService {
  constructor(
    @InjectModel(Admin.name) private readonly adminModel: Model<Admin>,
  ) {}

  /**
   * validates whether the admin associated with the id is valid or not
   * - usable inside the jwt.strategy validate() method
   * @param id ID of the admin
   * @returns boolean
   * @throws UnauthorizedException if the user is not found or is not active
   */
  async validateAdminId(id: string): Promise<boolean> {
    const admin = await this.adminModel
      .findById(id, { _id: true, status: true })
      .lean();
    if (!admin) {
      throw new UnauthorizedException({
        statusCode: 401,
        message: 'Invalid credential',
      });
    }
    if (admin.status !== AdminStatus.ACTIVE) {
      throw new UnauthorizedException({
        statusCode: 401,
        message: 'Account not active. Current status: ' + admin.status,
      });
    }
    return true;
  }

  private serializeProfile(admin: Partial<Admin>) {
    return plainToClass(AdminProfileSerializer, admin, {
      excludeExtraneousValues: true,
    });
  }

  async getProfile(id: string) {
    const adminData = await this.adminModel
      .findById(id, ADMIN_PROFILE_PROJECTION)
      .lean();
    return this.serializeProfile(adminData);
  }

  async findByEmail(email: string) {
    return this.adminModel.findOne({ email }).lean();
  }

  async validateLoginDetails(email: string, inputPassword: string) {
    const admin = await this.findByEmail(email);
    if (!admin) {
      throw new UnauthorizedException({
        message: 'Invalid email',
      });
    }
    const { password: originalPassword } = admin;
    if (!isPasswordMatch(inputPassword, originalPassword)) {
      throw new UnauthorizedException({
        message: 'Invalid password',
      });
    }
    return admin;
  }
}
