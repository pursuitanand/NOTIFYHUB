import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, uniqueEmail } from './utils/test-app';
import { UsersService } from '../src/users/users.service';
import { Role } from '../src/common/enums/role.enum';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let usersService: UsersService;

  beforeAll(async () => {
    app = await createTestApp();
    usersService = app.get(UsersService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new account and returns a token pair', async () => {
      const email = uniqueEmail('register');

      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password: 'Str0ngP@ssword!', fullName: 'New User' })
        .expect(201);

      expect(res.body.data.accessToken).toEqual(expect.any(String));
      expect(res.body.data.refreshToken).toEqual(expect.any(String));
      expect(res.body.data.user.email).toBe(email);
      expect(res.body.data.user.role).toBe(Role.USER);
    });

    it('rejects a duplicate email', async () => {
      const email = uniqueEmail('duplicate');
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password: 'Str0ngP@ssword!', fullName: 'First' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password: 'Str0ngP@ssword!', fullName: 'Second' })
        .expect(409);
    });

    it('rejects a weak password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: uniqueEmail('weak'),
          password: 'short',
          fullName: 'Weak',
        })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials', async () => {
      const email = uniqueEmail('login');
      await usersService.create({
        email,
        password: 'Str0ngP@ssword!',
        fullName: 'Login User',
      });

      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password: 'Str0ngP@ssword!' })
        .expect(200);

      expect(res.body.data.accessToken).toEqual(expect.any(String));
    });

    it('rejects an incorrect password', async () => {
      const email = uniqueEmail('badlogin');
      await usersService.create({
        email,
        password: 'Str0ngP@ssword!',
        fullName: 'Bad Login',
      });

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password: 'WrongPassword!' })
        .expect(401);
    });
  });

  describe('Protected routes', () => {
    it('rejects requests with no token', async () => {
      await request(app.getHttpServer()).get('/api/notifications').expect(401);
    });

    it('rejects requests with an invalid token', async () => {
      await request(app.getHttpServer())
        .get('/api/notifications')
        .set('Authorization', 'Bearer not-a-real-token')
        .expect(401);
    });

    it('allows requests with a valid access token', async () => {
      const email = uniqueEmail('protected');
      const registerRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email,
          password: 'Str0ngP@ssword!',
          fullName: 'Protected User',
        })
        .expect(201);

      await request(app.getHttpServer())
        .get('/api/notifications')
        .set('Authorization', `Bearer ${registerRes.body.data.accessToken}`)
        .expect(200);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('exchanges a valid refresh token for a new token pair', async () => {
      const email = uniqueEmail('refresh');
      const registerRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password: 'Str0ngP@ssword!', fullName: 'Refresh User' })
        .expect(201);

      const refreshRes = await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({ refreshToken: registerRes.body.data.refreshToken })
        .expect(200);

      expect(refreshRes.body.data.accessToken).toEqual(expect.any(String));
    });

    it('rejects an already-rotated refresh token', async () => {
      const email = uniqueEmail('rotate');
      const registerRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password: 'Str0ngP@ssword!', fullName: 'Rotate User' })
        .expect(201);

      const oldRefreshToken = registerRes.body.data.refreshToken;

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({ refreshToken: oldRefreshToken })
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({ refreshToken: oldRefreshToken })
        .expect(401);
    });
  });
});
