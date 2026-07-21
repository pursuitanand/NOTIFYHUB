import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import SMTPTransport from 'nodemailer/lib/smtp-transport';

export interface SendEmailInput {
  to: string;
  subject: string;
  body: string;
}

export interface SendEmailResult {
  provider: string;
  messageId: string;
}

/**
 * Sends mail via SMTP (Mailhog/Mailpit in local/docker, any real SMTP
 * relay in production - just swap the env vars). No provider-specific
 * SDK lock-in: standard SMTP works with SendGrid, SES, Postmark, etc.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter?: nodemailer.Transporter<SMTPTransport.SentMessageInfo>;
  private readonly transportMode: string;
  private readonly from: string;

  constructor(private readonly configService: ConfigService) {
    this.from = this.configService.get<string>('mail.from')!;
    this.transportMode = this.configService.get<string>('mail.transport')!;

    if (this.transportMode === 'smtp') {
      const user = this.configService.get<string>('mail.user');
      const password = this.configService.get<string>('mail.password');

      this.transporter = nodemailer.createTransport({
        host: this.configService.get<string>('mail.host'),
        port: this.configService.get<number>('mail.port'),
        secure: this.configService.get<boolean>('mail.secure'),
        auth: user && password ? { user, pass: password } : undefined,
      });
    }
  }

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    if (this.transportMode === 'log') {
      const messageId = `log-${Date.now()}`;
      this.logger.log(
        `[MAIL_TRANSPORT=log] To: ${input.to} | Subject: ${input.subject}\n${input.body}`,
      );
      return { provider: 'log', messageId };
    }

    const info: SMTPTransport.SentMessageInfo =
      await this.transporter!.sendMail({
        from: this.from,
        to: input.to,
        subject: input.subject,
        html: input.body,
      });

    this.logger.log(`Email sent to ${input.to} (messageId=${info.messageId})`);
    return { provider: 'smtp', messageId: info.messageId };
  }
}
