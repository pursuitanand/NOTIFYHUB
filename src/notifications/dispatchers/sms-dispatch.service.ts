import { Injectable, Logger } from '@nestjs/common';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import { Counter } from 'prom-client';
import { SmsService } from '../../sms/sms.service';
import { NotificationsService } from '../notifications.service';
import { NotificationJobData } from '../notifications.constants';
import {
  NOTIFICATIONS_FAILED_TOTAL,
  NOTIFICATIONS_SENT_TOTAL,
} from '../../metrics/metrics.module';

@Injectable()
export class SmsDispatchService {
  private readonly logger = new Logger(SmsDispatchService.name);

  constructor(
    private readonly smsService: SmsService,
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

    if (!notification.recipient.phone) {
      await this.notificationsService.markFailed(
        notification.id,
        'Recipient has no phone number',
      );
      this.failedCounter.inc({ channel: 'sms' });
      return;
    }

    try {
      await this.smsService.send({
        to: notification.recipient.phone,
        body: `${notification.subject}: ${notification.body}`,
      });
      await this.notificationsService.markSent(notification.id);
      this.sentCounter.inc({ channel: 'sms' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      await this.notificationsService.markFailed(notification.id, message);
      this.failedCounter.inc({ channel: 'sms' });
      throw error;
    }
  }
}
