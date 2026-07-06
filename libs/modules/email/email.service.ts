import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import * as handlebars from 'handlebars';
import { promises as fs } from 'fs';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor(
    private readonly configService: ConfigService<TAllConfig>,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.getOrThrow('email.host', { infer: true }),
      port: this.configService.getOrThrow('email.port', { infer: true }),
      secure: this.configService.getOrThrow('email.secure', { infer: true }),
      requireTLS: true,
      auth: {
        user: this.configService.getOrThrow('email.user', { infer: true }),
        pass: this.configService.getOrThrow('email.pass', { infer: true }),
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      // logger: true,
      // debug: true,
    });
  }

  async sendEmail(
    to: string,
    subject: string,
    template: string,
    context: any,
  ): Promise<void> {

    console.log('EmailService.sendEmail called with:', {
      to,
      subject,
      template,
      context,
    });
    const templatePath = join(
      process.cwd(),
      'libs/modules/email/templates',
      `${template}.hbs`,
    );
    const source = await fs.readFile(templatePath, 'utf-8');
    const compiledTemplate = handlebars.compile(source);
    const html = compiledTemplate(context);

    const mailOptions = {
      from: this.configService.getOrThrow('email.from', { infer: true }),
      to,
      subject,
      html,
    };

    await this.transporter.sendMail(mailOptions);
    
  }
}
