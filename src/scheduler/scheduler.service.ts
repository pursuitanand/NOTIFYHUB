import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(private readonly notificationsService: NotificationsService) {}

  /**
   * Sweeps for notifications whose `scheduledFor` timestamp has passed but
   * that were never enqueued (created via the API with a future date), and
   * dispatches them onto the appropriate BullMQ queue.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async dispatchDueScheduledNotifications(): Promise<void> {
    const due = await this.notificationsService.findDueScheduled();
    if (due.length === 0) {
      return;
    }

    this.logger.log(`Dispatching ${due.length} due scheduled notification(s)`);
    await Promise.all(
      due.map((notification) =>
        this.notificationsService.enqueue(notification),
      ),
    );
  }
}
