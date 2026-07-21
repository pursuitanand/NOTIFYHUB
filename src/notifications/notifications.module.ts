import { Module, Provider } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { BullModule, getQueueToken } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from './entities/notification.entity';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import {
  NOTIFICATION_QUEUES,
  NotificationJobData,
} from './notifications.constants';
import { EmailProcessor } from './processors/email.processor';
import { SmsProcessor } from './processors/sms.processor';
import { PushProcessor } from './processors/push.processor';
import { EmailDispatchService } from './dispatchers/email-dispatch.service';
import { SmsDispatchService } from './dispatchers/sms-dispatch.service';
import { PushDispatchService } from './dispatchers/push-dispatch.service';
import { MemoryQueue } from './queue/memory-queue';
import { EmailModule } from '../email/email.module';
import { SmsModule } from '../sms/sms.module';
import { PushModule } from '../push/push.module';
import { MetricsModule } from '../metrics/metrics.module';

// Read directly from process.env (not ConfigService) because this decides
// static module wiring, which is evaluated before Nest's DI container - and
// therefore before ConfigService exists. main.ts loads dotenv first, so
// .env values are already in process.env by the time this file is imported.
const queueDriver = process.env.QUEUE_DRIVER || 'bullmq';
const useMemoryQueue = queueDriver === 'memory';

// NotificationsService injects these queue tokens, and the dispatchers they
// wrap inject NotificationsService back - a real circular dependency once
// producer and consumer are fused in-process (BullMQ never has this problem
// because Redis decouples them). Resolving the dispatcher lazily through
// ModuleRef at call time (instead of via constructor injection) breaks the
// cycle: these factories only need ModuleRef up front, so NotificationsService
// and the dispatchers can each finish constructing independently.
function memoryQueueProvider(
  queueName: (typeof NOTIFICATION_QUEUES)[keyof typeof NOTIFICATION_QUEUES],
  DispatcherClass: new (...args: never[]) => {
    handle(data: NotificationJobData): Promise<void>;
  },
): Provider {
  return {
    provide: getQueueToken(queueName),
    useFactory: (moduleRef: ModuleRef) =>
      new MemoryQueue(queueName, {
        handle: (data: NotificationJobData) =>
          moduleRef.get(DispatcherClass, { strict: false }).handle(data),
      }),
    inject: [ModuleRef],
  };
}

const memoryQueueProviders: Provider[] = [
  memoryQueueProvider(NOTIFICATION_QUEUES.email, EmailDispatchService),
  memoryQueueProvider(NOTIFICATION_QUEUES.sms, SmsDispatchService),
  memoryQueueProvider(NOTIFICATION_QUEUES.push, PushDispatchService),
];

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification]),
    ...(useMemoryQueue
      ? []
      : [
          BullModule.registerQueue(
            { name: NOTIFICATION_QUEUES.email },
            { name: NOTIFICATION_QUEUES.sms },
            { name: NOTIFICATION_QUEUES.push },
          ),
        ]),
    EmailModule,
    SmsModule,
    PushModule,
    MetricsModule,
  ],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    EmailDispatchService,
    SmsDispatchService,
    PushDispatchService,
    ...(useMemoryQueue
      ? memoryQueueProviders
      : [EmailProcessor, SmsProcessor, PushProcessor]),
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
