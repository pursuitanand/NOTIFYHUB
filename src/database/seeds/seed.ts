// Must run before AppModule is imported - see the comment in app.module.ts.
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from '../../app.module';
import { UsersService } from '../../users/users.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { Role } from '../../common/enums/role.enum';
import { NotificationChannel } from '../../common/enums/notification.enum';

const logger = new Logger('Seed');

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
  });

  const usersService = app.get(UsersService);
  const notificationsService = app.get(NotificationsService);

  const seedUsers = [
    {
      email: 'admin@notifyhub.dev',
      password: 'Admin123!',
      fullName: 'Ada Admin',
      phone: '+15005550001',
      role: Role.ADMIN,
    },
    {
      email: 'manager@notifyhub.dev',
      password: 'Manager123!',
      fullName: 'Mira Manager',
      phone: '+15005550002',
      role: Role.MANAGER,
    },
    {
      email: 'user@notifyhub.dev',
      password: 'User123!',
      fullName: 'Uma User',
      phone: '+15005550003',
      role: Role.USER,
    },
  ];

  const createdUsers: Record<string, string> = {};

  for (const seedUser of seedUsers) {
    const existing = await usersService.findByEmail(seedUser.email);
    if (existing) {
      logger.log(`User ${seedUser.email} already exists, skipping`);
      createdUsers[seedUser.email] = existing.id;
      continue;
    }
    const created = await usersService.create(seedUser);
    createdUsers[seedUser.email] = created.id;
    logger.log(`Created user ${seedUser.email} (${seedUser.role})`);
  }

  const demoUserId = createdUsers['user@notifyhub.dev'];
  const demoUser = {
    userId: demoUserId,
    email: 'user@notifyhub.dev',
    role: Role.USER,
  };

  await notificationsService.create(
    {
      channel: NotificationChannel.EMAIL,
      subject: 'Welcome to NotifyHub',
      body: 'Thanks for joining NotifyHub. This is a seeded demo notification.',
    },
    demoUser,
  );

  await notificationsService.create(
    {
      channel: NotificationChannel.SMS,
      subject: 'Verification code',
      body: 'Your NotifyHub verification code is 123456.',
    },
    demoUser,
  );

  await notificationsService.create(
    {
      channel: NotificationChannel.PUSH,
      subject: 'New feature available',
      body: 'Scheduled notifications are now live in NotifyHub.',
    },
    demoUser,
  );

  logger.log('Seed complete. Demo credentials:');
  for (const seedUser of seedUsers) {
    logger.log(
      `  ${seedUser.role.padEnd(8)} ${seedUser.email} / ${seedUser.password}`,
    );
  }

  await app.close();
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    logger.error('Seed failed', error);
    process.exit(1);
  });
