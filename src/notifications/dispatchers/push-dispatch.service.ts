import { Injectable, Logger } from '@nestjs/common';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import { Counter } from 'prom-client';
import { PushService } from '../../push/push.service';
import { NotificationsService } from '../notifications.service';
import { NotificationJobData } from '../notifications.constants';
import {
  NOTIFICATIONS_FAILED_TOTAL,
  NOTIFICATIONS_SENT_TOTAL,
} from '../../metrics/metrics.module';

@Injectable()
export class PushDispatchService {
  private readonly logger = new Logger(PushDispatchService.name);

  constructor(
    private readonly pushService: PushService,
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
      await this.pushService.send({
        to: notification.recipient.id,
        title: notification.subject,
        body: notification.body,
        data: notification.metadata,
      });
      await this.notificationsService.markSent(notification.id);
      this.sentCounter.inc({ channel: 'push' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      await this.notificationsService.markFailed(notification.id, message);
      this.failedCounter.inc({ channel: 'push' });
      throw error;
    }
  }
}
