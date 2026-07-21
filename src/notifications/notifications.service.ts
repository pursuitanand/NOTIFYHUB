import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { LessThanOrEqual, Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';
import { CreateNotificationDto } from './dto/create-notification.dto';
import {
  NotificationChannel,
  NotificationStatus,
} from '../common/enums/notification.enum';
import {
  NOTIFICATION_QUEUES,
  NotificationJobData,
} from './notifications.constants';
import { AuthenticatedUser } from '../auth/types/authenticated-user.interface';
import { Role } from '../common/enums/role.enum';

const JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 2000 },
  removeOnComplete: 500,
  removeOnFail: 1000,
};

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
    @InjectQueue(NOTIFICATION_QUEUES.email)
    private readonly emailQueue: Queue<NotificationJobData>,
    @InjectQueue(NOTIFICATION_QUEUES.sms)
    private readonly smsQueue: Queue<NotificationJobData>,
    @InjectQueue(NOTIFICATION_QUEUES.push)
    private readonly pushQueue: Queue<NotificationJobData>,
  ) {}

  async create(
    dto: CreateNotificationDto,
    requester: AuthenticatedUser,
  ): Promise<Notification> {
    const recipientId = dto.recipientId ?? requester.userId;

    if (recipientId !== requester.userId && requester.role === Role.USER) {
      throw new ForbiddenException(
        'Users may only send notifications to themselves',
      );
    }

    const scheduledFor = dto.scheduledFor ? new Date(dto.scheduledFor) : null;
    const isFutureSchedule =
      !!scheduledFor && scheduledFor.getTime() > Date.now();

    const notification = this.notificationsRepository.create({
      recipientId,
      channel: dto.channel,
      subject: dto.subject,
      body: dto.body,
      metadata: dto.metadata,
      scheduledFor,
      status: NotificationStatus.PENDING,
    });
    const saved = await this.notificationsRepository.save(notification);

    if (!isFutureSchedule) {
      await this.enqueue(saved);
    }

    return saved;
  }

  /** Enqueues a pending/due notification onto its channel's BullMQ queue. */
  async enqueue(notification: Notification): Promise<void> {
    const queue = this.queueFor(notification.channel);
    await queue.add(
      'dispatch',
      { notificationId: notification.id },
      JOB_OPTIONS,
    );
    await this.notificationsRepository.update(notification.id, {
      status: NotificationStatus.QUEUED,
    });
  }

  /** Used by the scheduler to pick up due, not-yet-queued scheduled notifications. */
  findDueScheduled(): Promise<Notification[]> {
    return this.notificationsRepository.find({
      where: {
        status: NotificationStatus.PENDING,
        scheduledFor: LessThanOrEqual(new Date()),
      },
    });
  }

  async findAllForUser(user: AuthenticatedUser): Promise<Notification[]> {
    if (user.role === Role.ADMIN || user.role === Role.MANAGER) {
      return this.notificationsRepository.find({
        order: { createdAt: 'DESC' },
      });
    }
    return this.notificationsRepository.find({
      where: { recipientId: user.userId },
      order: { createdAt: 'DESC' },
    });
  }

  async findOneForUser(
    id: string,
    user: AuthenticatedUser,
  ): Promise<Notification> {
    const notification = await this.notificationsRepository.findOne({
      where: { id },
    });
    if (!notification) {
      throw new NotFoundException(`Notification ${id} not found`);
    }
    const isOwner = notification.recipientId === user.userId;
    const isPrivileged = user.role === Role.ADMIN || user.role === Role.MANAGER;
    if (!isOwner && !isPrivileged) {
      throw new ForbiddenException('You cannot view this notification');
    }
    return notification;
  }

  async markSent(id: string): Promise<void> {
    await this.notificationsRepository.update(id, {
      status: NotificationStatus.SENT,
      sentAt: new Date(),
    });
  }

  async markFailed(id: string, reason: string): Promise<void> {
    const notification = await this.notificationsRepository.findOne({
      where: { id },
    });
    await this.notificationsRepository.update(id, {
      status: NotificationStatus.FAILED,
      failureReason: reason,
      retryCount: (notification?.retryCount ?? 0) + 1,
    });
  }

  findById(id: string): Promise<Notification | null> {
    return this.notificationsRepository.findOne({ where: { id } });
  }

  findByIdWithRecipient(id: string): Promise<Notification | null> {
    return this.notificationsRepository.findOne({
      where: { id },
      relations: ['recipient'],
    });
  }

  private queueFor(channel: NotificationChannel): Queue<NotificationJobData> {
    switch (channel) {
      case NotificationChannel.EMAIL:
        return this.emailQueue;
      case NotificationChannel.SMS:
        return this.smsQueue;
      case NotificationChannel.PUSH:
        return this.pushQueue;
    }
  }
}
