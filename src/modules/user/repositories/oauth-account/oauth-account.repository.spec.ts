import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OauthAccountRepository } from './oauth-account.repository';
import { OauthAccount } from '../../entities/oauth-account.entity';
import { User } from '../../entities/user.entity';
import { UserProfile } from '../../entities/user-profile.entity';

describe('OauthAccountRepository', () => {
  let repository: OauthAccountRepository;
  let oauthAccountRepositoryMock: any;
  let userRepositoryMock: any;
  let insertQueryBuilder: any;
  let userQueryBuilder: any;
  let manager: any;

  const link = { provider: 'google' as const, providerUserId: 'google-sub' };

  beforeEach(async () => {
    insertQueryBuilder = {
      insert: jest.fn().mockReturnThis(),
      into: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      orIgnore: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue(undefined),
    };
    userQueryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({ id: 'user-1' }),
    };
    manager = {
      create: jest.fn((_entity, payload) => payload),
      save: jest.fn((payload) => Promise.resolve({ id: 'user-1', ...payload })),
      insert: jest.fn().mockResolvedValue(undefined),
    };
    oauthAccountRepositoryMock = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(() => insertQueryBuilder),
    };
    userRepositoryMock = {
      createQueryBuilder: jest.fn(() => userQueryBuilder),
      update: jest.fn().mockResolvedValue(undefined),
      manager: {
        transaction: jest.fn((work) => work(manager)),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OauthAccountRepository,
        {
          provide: getRepositoryToken(OauthAccount),
          useValue: oauthAccountRepositoryMock,
        },
        { provide: getRepositoryToken(User), useValue: userRepositoryMock },
      ],
    }).compile();

    repository = module.get<OauthAccountRepository>(OauthAccountRepository);
  });

  describe('findUserByProvider', () => {
    it('should return the user of the linked account', async () => {
      const user = { id: 'user-1' };
      oauthAccountRepositoryMock.findOne.mockResolvedValue({ user });

      const result = await repository.findUserByProvider(link);

      expect(result).toBe(user);
      expect(oauthAccountRepositoryMock.findOne).toHaveBeenCalledWith({
        where: { provider: 'google', providerUserId: 'google-sub' },
        relations: { user: { role: true } },
      });
    });

    it('should return null when the identity is not linked', async () => {
      oauthAccountRepositoryMock.findOne.mockResolvedValue(null);

      const result = await repository.findUserByProvider(link);

      expect(result).toBeNull();
    });
  });

  describe('findUserByEmail', () => {
    it('should look the user up case-insensitively with its role', async () => {
      const result = await repository.findUserByEmail('client@example.com');

      expect(result).toEqual({ id: 'user-1' });
      expect(userQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'user.role',
        'role',
      );
      expect(userQueryBuilder.where).toHaveBeenCalledWith(
        'LOWER(user.email) = LOWER(:email)',
        { email: 'client@example.com' },
      );
    });
  });

  describe('linkAccount', () => {
    it('should insert the identity ignoring an existing link', async () => {
      await repository.linkAccount('user-1', link);

      expect(insertQueryBuilder.into).toHaveBeenCalledWith(OauthAccount);
      expect(insertQueryBuilder.values).toHaveBeenCalledWith({
        userId: 'user-1',
        provider: 'google',
        providerUserId: 'google-sub',
      });
      expect(insertQueryBuilder.orIgnore).toHaveBeenCalled();
      expect(insertQueryBuilder.execute).toHaveBeenCalled();
    });
  });

  describe('markEmailVerified', () => {
    it('should set the verified flag', async () => {
      await repository.markEmailVerified('user-1');

      expect(userRepositoryMock.update).toHaveBeenCalledWith('user-1', {
        isEmailVerified: true,
      });
    });
  });

  describe('createUserWithAccount', () => {
    const payload = { email: 'client@example.com', isEmailVerified: true };

    it('should create the user, identity and profile in one transaction', async () => {
      const result = await repository.createUserWithAccount(
        payload,
        link,
        'Taras',
      );

      expect(result).toEqual({ id: 'user-1', ...payload });
      expect(userRepositoryMock.manager.transaction).toHaveBeenCalled();
      expect(manager.create).toHaveBeenCalledWith(User, payload);
      expect(manager.insert).toHaveBeenCalledWith(OauthAccount, {
        userId: 'user-1',
        provider: 'google',
        providerUserId: 'google-sub',
      });
      expect(manager.insert).toHaveBeenCalledWith(UserProfile, {
        userId: 'user-1',
        fullName: 'Taras',
      });
    });

    it('should skip the profile when the name is unknown', async () => {
      await repository.createUserWithAccount(payload, link, null);

      expect(manager.insert).toHaveBeenCalledTimes(1);
      expect(manager.insert).not.toHaveBeenCalledWith(
        UserProfile,
        expect.anything(),
      );
    });
  });
});
