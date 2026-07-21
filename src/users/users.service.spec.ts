import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { Role } from '../common/enums/role.enum';

jest.mock('bcrypt');
const mockedBcrypt = jest.mocked(bcrypt);

type MockRepo = Partial<Record<keyof Repository<User>, jest.Mock>>;

describe('UsersService', () => {
  let service: UsersService;
  let repository: MockRepo;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            create: jest.fn((input) => input),
            save: jest.fn((input) =>
              Promise.resolve({ id: 'generated-id', ...input }),
            ),
            remove: jest.fn(),
            update: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(UsersService);
    repository = module.get(getRepositoryToken(User));
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('hashes the password and persists a new user', async () => {
      repository.findOne!.mockResolvedValue(null);
      mockedBcrypt.hash.mockResolvedValue('hashed-password' as never);

      const user = await service.create({
        email: 'new@example.com',
        password: 'Str0ngP@ssword!',
        fullName: 'New User',
      });

      expect(user.passwordHash).toBe('hashed-password');
      expect(repository.save).toHaveBeenCalled();
    });

    it('rejects duplicate emails', async () => {
      repository.findOne!.mockResolvedValue({ id: 'existing' });

      await expect(
        service.create({
          email: 'taken@example.com',
          password: 'Str0ngP@ssword!',
          fullName: 'Taken',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('returns the user when found', async () => {
      const user = { id: '1', role: Role.USER } as User;
      repository.findOne!.mockResolvedValue(user);

      await expect(service.findOne('1')).resolves.toEqual(user);
    });

    it('throws NotFoundException when missing', async () => {
      repository.findOne!.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
