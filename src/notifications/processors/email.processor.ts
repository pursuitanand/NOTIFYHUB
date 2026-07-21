import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { EmailDispatchService } from '../dispatchers/email-dispatch.service';
import {
  NOTIFICATION_QUEUES,
  NotificationJobData,
} from '../notifications.constants';

@Processor(NOTIFICATION_QUEUES.email)
export class EmailProcessor extends WorkerHost {
  constructor(private readonly dispatcher: EmailDispatchService) {
    super();
  }

  process(job: Job<NotificationJobData>): Promise<void> {
    return this.dispatcher.handle(job.data);
  }
}
