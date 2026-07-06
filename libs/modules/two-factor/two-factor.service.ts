import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as OTPAuth from 'otpauth';
import * as QRCode from 'qrcode';
import { randomBytes } from 'crypto';
import { hashSync, compareSync } from 'bcryptjs';
import { User } from '@/libs/schemas/user.schema';

const RECOVERY_CODE_COUNT = 10;
const APP_NAME = 'Dailerfy';

@Injectable()
export class TwoFactorService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async generateSecret(userId: string): Promise<{ secret: string; qrCodeDataUrl: string }> {
    const user = await this.userModel.findById(userId).select('+twoFactorSecret').exec();
    if (!user) throw new NotFoundException('User not found');

    if (user.isTwoFactorEnabled) {
      throw new BadRequestException('Two-factor authentication is already enabled');
    }

    const totp = new OTPAuth.TOTP({
      issuer: APP_NAME,
      label: user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });

    const secret = totp.secret.base32;
    await this.userModel.findByIdAndUpdate(userId, { twoFactorSecret: secret });

    const otpauthUrl = totp.toString();
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    return { secret, qrCodeDataUrl };
  }

  async verifyAndEnable(
    userId: string,
    token: string,
  ): Promise<{ recoveryCodes: string[] }> {
    const user = await this.userModel
      .findById(userId)
      .select('+twoFactorSecret')
      .exec();
    if (!user) throw new NotFoundException('User not found');

    if (user.isTwoFactorEnabled) {
      throw new BadRequestException('Two-factor authentication is already enabled');
    }

    if (!user.twoFactorSecret) {
      throw new BadRequestException('Please generate a 2FA secret first');
    }

    const isValid = this.verifyToken(user.twoFactorSecret, token);
    if (!isValid) {
      throw new BadRequestException('Invalid verification code');
    }

    const { plain, hashed } = this.generateRecoveryCodes();

    await this.userModel.findByIdAndUpdate(userId, {
      isTwoFactorEnabled: true,
      twoFactorRecoveryCodes: hashed,
    });

    return { recoveryCodes: plain };
  }

  async validateToken(userId: string, token: string): Promise<boolean> {
    const user = await this.userModel
      .findById(userId)
      .select('+twoFactorSecret')
      .exec();
    if (!user || !user.twoFactorSecret) {
      throw new BadRequestException('Two-factor authentication is not set up');
    }

    const isValid = this.verifyToken(user.twoFactorSecret, token);
    if (!isValid) {
      throw new BadRequestException('Invalid verification code');
    }
    return true;
  }

  async validateRecoveryCode(userId: string, code: string): Promise<boolean> {
    const user = await this.userModel
      .findById(userId)
      .select('+twoFactorRecoveryCodes')
      .exec();
    if (!user) throw new NotFoundException('User not found');

    const codes = user.twoFactorRecoveryCodes || [];
    const matchIndex = codes.findIndex((hashed) => compareSync(code, hashed));
    if (matchIndex === -1) {
      throw new BadRequestException('Invalid recovery code');
    }

    // Remove used code
    codes.splice(matchIndex, 1);
    await this.userModel.findByIdAndUpdate(userId, {
      twoFactorRecoveryCodes: codes,
    });

    return true;
  }

  async disable(userId: string, token: string): Promise<void> {
    const user = await this.userModel
      .findById(userId)
      .select('+twoFactorSecret')
      .exec();
    if (!user) throw new NotFoundException('User not found');

    if (!user.isTwoFactorEnabled) {
      throw new BadRequestException('Two-factor authentication is not enabled');
    }

    const isValid = this.verifyToken(user.twoFactorSecret, token);
    if (!isValid) {
      throw new BadRequestException('Invalid verification code');
    }

    await this.userModel.findByIdAndUpdate(userId, {
      isTwoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorRecoveryCodes: [],
    });
  }

  async regenerateRecoveryCodes(
    userId: string,
    token: string,
  ): Promise<{ recoveryCodes: string[] }> {
    const user = await this.userModel
      .findById(userId)
      .select('+twoFactorSecret')
      .exec();
    if (!user) throw new NotFoundException('User not found');

    if (!user.isTwoFactorEnabled) {
      throw new BadRequestException('Two-factor authentication is not enabled');
    }

    const isValid = this.verifyToken(user.twoFactorSecret, token);
    if (!isValid) {
      throw new BadRequestException('Invalid verification code');
    }

    const { plain, hashed } = this.generateRecoveryCodes();
    await this.userModel.findByIdAndUpdate(userId, {
      twoFactorRecoveryCodes: hashed,
    });

    return { recoveryCodes: plain };
  }

  private verifyToken(secret: string, token: string): boolean {
    const totp = new OTPAuth.TOTP({
      issuer: APP_NAME,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secret),
    });
    const delta = totp.validate({ token, window: 1 });
    return delta !== null;
  }

  private generateRecoveryCodes(): { plain: string[]; hashed: string[] } {
    const plain: string[] = [];
    const hashed: string[] = [];
    for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
      const code = randomBytes(4).toString('hex').toUpperCase();
      plain.push(code);
      hashed.push(hashSync(code, 10));
    }
    return { plain, hashed };
  }
}
