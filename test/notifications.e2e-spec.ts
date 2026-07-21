import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, uniqueEmail } from './utils/test-app';
import { UsersService } from '../src/users/users.service';
import { Role } from '../src/common/enums/role.enum';
import { NotificationChannel } from '../src/common/enums/notification.enum';

const MAILHOG_API_URL = process.env.MAILHOG_API_URL ?? 'http://localhost:8026';

async function waitForStatus(
  app: INestApplication,
  token: string,
  notificationId: string,
  expected: string,
  timeoutMs = 15000,
): Promise<Record<string, unknown>> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await request(app.getHttpServer())
      .get(`/api/notifications/${notificationId}`)
      .set('Authorization', `Bearer ${token}`);
    if (res.body.data?.status === expected) {
      return res.body.data;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(
    `Notification ${notificationId} never reached status "${expected}"`,
  );
}

async function findMailhogMessage(subject: string, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILHOG_API_URL}/api/v2/messages`);
    if (res.ok) {
      const body = (await res.json()) as {
        items: Array<{ Content: { Headers: any } }>;
      };
      const match = body.items.find((item) =>
        item.Content.Headers.Subject?.[0]?.includes(subject),
      );
      if (match) {
        return match;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No email with subject "${subject}" arrived at Mailhog`);
}

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  let usersService: UsersService;

  beforeAll(async () => {
    app = await createTestApp();
    usersService = app.get(UsersService);
  });

  afterAll(async () => {
    await app.close();
  });

  async function registerAndLogin(email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email,
        password: 'Str0ngP@ssword!',
        fullName: 'Notification User',
      })
      .expect(201);
    return {
      accessToken: res.body.data.accessToken as string,
      userId: res.body.data.user.id as string,
    };
  }

  it('sends an email notification end-to-end through Redis/BullMQ and Mailhog', async () => {
    const email = uniqueEmail('email-e2e');
    const { accessToken } = await registerAndLogin(email);
    const subject = `E2E Test Subject ${Date.now()}`;

    const createRes = await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        channel: NotificationChannel.EMAIL,
        subject,
        body: 'Hello from the e2e suite',
      })
      .expect(201);

    const notificationId = createRes.body.data.id as string;
    expect(createRes.body.data.status).toBe('queued');

    const sent = await waitForStatus(app, accessToken, notificationId, 'sent');
    expect(sent.sentAt).toBeTruthy();

    await findMailhogMessage(subject);
  }, 30000);

  it('lets a user create a notification for themselves but not for others', async () => {
    const emailA = uniqueEmail('user-a');
    const emailB = uniqueEmail('user-b');
    const { accessToken: tokenA } = await registerAndLogin(emailA);
    const { userId: userIdB } = await registerAndLogin(emailB);

    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        channel: NotificationChannel.PUSH,
        subject: 'Not allowed',
        body: 'Should be rejected',
        recipientId: userIdB,
      })
      .expect(403);
  });

  it('allows an admin to send a notification to any user', async () => {
    const adminEmail = uniqueEmail('admin');
    const admin = await usersService.create({
      email: adminEmail,
      password: 'Str0ngP@ssword!',
      fullName: 'Admin User',
      role: Role.ADMIN,
    });
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: adminEmail, password: 'Str0ngP@ssword!' })
      .expect(200);

    const recipientEmail = uniqueEmail('recipient');
    const { userId: recipientId } = await registerAndLogin(recipientEmail);

    const createRes = await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
      .send({
        channel: NotificationChannel.PUSH,
        subject: 'Admin broadcast',
        body: 'Sent on behalf of another user',
        recipientId,
      })
      .expect(201);

    expect(createRes.body.data.recipientId).toBe(recipientId);
    void admin;
  });

  it('schedules a future notification without dispatching it immediately', async () => {
    const email = uniqueEmail('scheduled');
    const { accessToken } = await registerAndLogin(email);

    const scheduledFor = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const createRes = await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        channel: NotificationChannel.EMAIL,
        subject: 'Scheduled later',
        body: 'This should stay pending',
        scheduledFor,
      })
      .expect(201);

    expect(createRes.body.data.status).toBe('pending');
  });

  it('prevents users from viewing notifications that belong to someone else', async () => {
    const ownerEmail = uniqueEmail('owner');
    const strangerEmail = uniqueEmail('stranger');
    const { accessToken: ownerToken } = await registerAndLogin(ownerEmail);
    const { accessToken: strangerToken } =
      await registerAndLogin(strangerEmail);

    const createRes = await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        channel: NotificationChannel.SMS,
        subject: 'Private',
        body: 'Owner only',
      })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/notifications/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${strangerToken}`)
      .expect(403);
  });
});
