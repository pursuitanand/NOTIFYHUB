import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { getQueueToken } from '@nestjs/bullmq';
import { ForbiddenException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { Notification } from './entities/notification.entity';
import { NOTIFICATION_QUEUES } from './notifications.constants';
import {
  NotificationChannel,
  NotificationStatus,
} from '../common/enums/notification.enum';
import { Role } from '../common/enums/role.enum';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let repository: {
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
    find: jest.Mock;
  };
  let emailQueue: { add: jest.Mock };

  const requester = {
    userId: 'user-1',
    email: 'user@example.com',
    role: Role.USER,
  };

  beforeEach(async () => {
    repository = {
      create: jest.fn((input) => input),
      save: jest.fn((input) => Promise.resolve({ id: 'notif-1', ...input })),
      update: jest.fn(),
      find: jest.fn(),
    };
    emailQueue = { add: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getRepositoryToken(Notification), useValue: repository },
        {
          provide: getQueueToken(NOTIFICATION_QUEUES.email),
          useValue: emailQueue,
        },
        {
          provide: getQueueToken(NOTIFICATION_QUEUES.sms),
          useValue: { add: jest.fn() },
        },
        {
          provide: getQueueToken(NOTIFICATION_QUEUES.push),
          useValue: { add: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(NotificationsService);
  });

  describe('create', () => {
    it('enqueues an immediate notification onto its channel queue', async () => {
      const result = await service.create(
        {
          channel: NotificationChannel.EMAIL,
          subject: 'Hello',
          body: 'World',
        },
        requester,
      );

      expect(emailQueue.add).toHaveBeenCalledWith(
        'dispatch',
        { notificationId: 'notif-1' },
        expect.any(Object),
      );
      expect(repository.update).toHaveBeenCalledWith('notif-1', {
        status: NotificationStatus.QUEUED,
      });
      expect(result.id).toBe('notif-1');
    });

    it('does not enqueue a future-scheduled notification', async () => {
      const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();

      await service.create(
        {
          channel: NotificationChannel.EMAIL,
          subject: 'Later',
          body: 'World',
          scheduledFor: future,
        },
        requester,
      );

      expect(emailQueue.add).not.toHaveBeenCalled();
    });

    it('prevents a regular user from sending on behalf of someone else', async () => {
      await expect(
        service.create(
          {
            channel: NotificationChannel.EMAIL,
            subject: 'Hello',
            body: 'World',
            recipientId: 'someone-else',
          },
          requester,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows an admin to send on behalf of someone else', async () => {
      const admin = {
        userId: 'admin-1',
        email: 'admin@example.com',
        role: Role.ADMIN,
      };

      await expect(
        service.create(
          {
            channel: NotificationChannel.EMAIL,
            subject: 'Hello',
            body: 'World',
            recipientId: 'someone-else',
          },
          admin,
        ),
      ).resolves.toBeDefined();
    });
  });
});
