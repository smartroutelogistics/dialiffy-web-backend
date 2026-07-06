import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PhoneNumber } from '@/libs/schemas/phone-number.schema';
import { SipCredentials } from '@/libs/schemas/sip-credentials.schema';
import { TelnyxService } from '@/libs/modules/telnyx/telnyx.service';
import { LoggerService } from '@/libs/common/modules/logger/logger.service';

@Injectable()
export class SipConnectionGateService {
  private readonly LOG_CONTEXT = 'SipConnectionGateService';

  constructor(
    @InjectModel(PhoneNumber.name)
    private readonly phoneNumberModel: Model<PhoneNumber>,
    @InjectModel(SipCredentials.name)
    private readonly sipCredentialsModel: Model<SipCredentials>,
    private readonly telnyxService: TelnyxService,
    private readonly logger: LoggerService,
  ) {}

  async setActiveForAdmin(adminId: string, active: boolean): Promise<void> {
    const numbers = await this.phoneNumberModel
      .find({ adminId: new Types.ObjectId(adminId) }, { sip_connection: 1 })
      .lean();

    const sipIds = numbers
      .map((n: any) => n.sip_connection)
      .filter(Boolean) as Types.ObjectId[];

    if (sipIds.length === 0) {
      return;
    }

    const creds = await this.sipCredentialsModel
      .find({ _id: { $in: sipIds } }, { connection_id: 1 })
      .lean();

    const connectionIds = creds
      .map((c: any) => c.connection_id)
      .filter(Boolean);

    this.logger.log(
      `Setting ${connectionIds.length} Telnyx credential connection(s) active=${active} for admin ${adminId}`,
      this.LOG_CONTEXT,
    );

    await Promise.all(
      connectionIds.map((id) =>
        this.telnyxService.setCredentialConnectionActive(id, active).catch((err) => {
          this.logger.error(
            `Failed to set active=${active} on connection ${id}: ${err.message}`,
            err.stack,
            this.LOG_CONTEXT,
          );
        }),
      ),
    );
  }

  async disableForAdmin(adminId: string): Promise<void> {
    return this.setActiveForAdmin(adminId, false);
  }

  async enableForAdmin(adminId: string): Promise<void> {
    return this.setActiveForAdmin(adminId, true);
  }
}
