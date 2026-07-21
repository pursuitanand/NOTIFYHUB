import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PushDispatchService } from '../dispatchers/push-dispatch.service';
import {
  NOTIFICATION_QUEUES,
  NotificationJobData,
} from '../notifications.constants';

@Processor(NOTIFICATION_QUEUES.push)
export class PushProcessor extends WorkerHost {
  constructor(private readonly dispatcher: PushDispatchService) {
    super();
  }

  process(job: Job<NotificationJobData>): Promise<void> {
    return this.dispatcher.handle(job.data);
  }
}
