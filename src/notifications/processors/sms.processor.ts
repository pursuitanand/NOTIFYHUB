import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { SmsDispatchService } from '../dispatchers/sms-dispatch.service';
import {
  NOTIFICATION_QUEUES,
  NotificationJobData,
} from '../notifications.constants';

@Processor(NOTIFICATION_QUEUES.sms)
export class SmsProcessor extends WorkerHost {
  constructor(private readonly dispatcher: SmsDispatchService) {
    super();
  }

  process(job: Job<NotificationJobData>): Promise<void> {
    return this.dispatcher.handle(job.data);
  }
}
