import { Injectable, Logger } from '@nestjs/common';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import { Counter } from 'prom-client';
import { EmailService } from '../../email/email.service';
import { NotificationsService } from '../notifications.service';
import { NotificationJobData } from '../notifications.constants';
import {
  NOTIFICATIONS_FAILED_TOTAL,
  NOTIFICATIONS_SENT_TOTAL,
} from '../../metrics/metrics.module';

@Injectable()
export class EmailDispatchService {
  private readonly logger = new Logger(EmailDispatchService.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly notificationsService: NotificationsService,
    @InjectMetric(NOTIFICATIONS_SENT_TOTAL)
    private readonly sentCounter: Counter<string>,
    @InjectMetric(NOTIFICATIONS_FAILED_TOTAL)
    private readonly failedCounter: Counter<string>,
  ) {}

  async handle(data: NotificationJobData): Promise<void> {
    const notification = await this.notificationsService.findByIdWithRecipient(
      data.notificationId,
    );
    if (!notification) {
      this.logger.warn(
        `Notification ${data.notificationId} no longer exists, skipping`,
      );
      return;
    }

    try {
      await this.emailService.send({
        to: notification.recipient.email,
        subject: notification.subject,
        body: notification.body,
      });
      await this.notificationsService.markSent(notification.id);
      this.sentCounter.inc({ channel: 'email' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      await this.notificationsService.markFailed(notification.id, message);
      this.failedCounter.inc({ channel: 'email' });
      throw error;
    }
  }
}
