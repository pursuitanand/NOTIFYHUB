import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/entities/user.entity';

jest.mock('bcrypt');
const mockedBcrypt = jest.mocked(bcrypt);

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;

  const buildUser = (overrides: Partial<User> = {}): User =>
    ({
      id: 'user-1',
      email: 'jane@example.com',
      passwordHash: 'hashed-password',
      fullName: 'Jane Doe',
      role: Role.USER,
      isActive: true,
      refreshTokenHash: null,
      ...overrides,
    }) as User;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            create: jest.fn(),
            findByEmail: jest.fn(),
            findOne: jest.fn(),
            setRefreshTokenHash: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('signed-token') },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('config-value') },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('login', () => {
    it('issues a token pair for valid credentials', async () => {
      const user = buildUser();
      usersService.findByEmail.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValue(true as never);
      mockedBcrypt.hash.mockResolvedValue('hashed-refresh-token' as never);

      const result = await service.login({
        email: user.email,
        password: 'correct-password',
      });

      expect(result.accessToken).toBe('signed-token');
      expect(result.refreshToken).toBe('signed-token');
      expect(result.user.email).toBe(user.email);
      expect(usersService.setRefreshTokenHash).toHaveBeenCalledWith(
        user.id,
        'hashed-refresh-token',
      );
      expect(jwtService.sign).toHaveBeenCalledTimes(2);
    });

    it('rejects an unknown email', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'whatever' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an incorrect password', async () => {
      const user = buildUser();
      usersService.findByEmail.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValue(false as never);

      await expect(
        service.login({ email: user.email, password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a deactivated account', async () => {
      const user = buildUser({ isActive: false });
      usersService.findByEmail.mockResolvedValue(user);
      mockedBcrypt.compare.mockResolvedValue(true as never);

      await expect(
        service.login({ email: user.email, password: 'correct-password' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('register', () => {
    it('creates the user and issues a token pair', async () => {
      const user = buildUser();
      usersService.create.mockResolvedValue(user);
      mockedBcrypt.hash.mockResolvedValue('hashed-refresh-token' as never);

      const result = await service.register({
        email: user.email,
        password: 'Str0ngP@ssword!',
        fullName: user.fullName,
      });

      expect(usersService.create).toHaveBeenCalled();
      expect(result.accessToken).toBe('signed-token');
    });
  });

  describe('logout', () => {
    it('clears the stored refresh token hash', async () => {
      await service.logout('user-1');
      expect(usersService.setRefreshTokenHash).toHaveBeenCalledWith(
        'user-1',
        null,
      );
    });
  });
});
