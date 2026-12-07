import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { USER_MESSAGES } from '../../constants/user-messages.constants';
import { UserSessionRepository } from '../../repositories/user-session/user-session.repository';
import { UsersRepository } from '../../repositories/users/users.repository';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let usersRepository: UsersRepository;
  let userSessionRepository: {
    findActiveByUserId: jest.Mock;
    revoke: jest.Mock;
  };

  beforeEach(async () => {
    const usersRepositoryMock = {
      findUsersByShopId: jest.fn(),
      findUserDetailsById: jest.fn(),
    };
    userSessionRepository = {
      findActiveByUserId: jest.fn(),
      revoke: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: UsersRepository, useValue: usersRepositoryMock },
        { provide: UserSessionRepository, useValue: userSessionRepository },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    usersRepository = module.get<UsersRepository>(UsersRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should paginate users by shop', async () => {
    const query = {
      shopId: '98f21967-fce6-4ceb-af61-304913f593a7',
      page: 2,
      limit: 10,
      email: 'john',
      phoneNumber: '555',
      sortOrder: 'asc' as const,
    };
    jest.mocked(usersRepository.findUsersByShopId).mockResolvedValue({
      items: [{ id: 'user-1' }] as any,
      total: 21,
    });

    const result = await service.getUsersByShop(query);

    expect(usersRepository.findUsersByShopId).toHaveBeenCalledWith(
      query.shopId,
      10,
      10,
      query.email,
      query.phoneNumber,
      query.sortOrder,
    );
    expect(result).toEqual({
      items: [{ id: 'user-1' }],
      total: 21,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });

  it('should return zero total pages when there are no users', async () => {
    const query = {
      shopId: '98f21967-fce6-4ceb-af61-304913f593a7',
      page: 1,
      limit: 20,
    };
    jest.mocked(usersRepository.findUsersByShopId).mockResolvedValue({
      items: [],
      total: 0,
    });

    const result = await service.getUsersByShop(query);

    expect(result).toEqual({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });
  });

  it('should pass undefined optional filters and default sort order', async () => {
    const query = {
      shopId: '98f21967-fce6-4ceb-af61-304913f593a7',
      page: 1,
      limit: 20,
    };
    jest.mocked(usersRepository.findUsersByShopId).mockResolvedValue({
      items: [],
      total: 0,
    });

    await service.getUsersByShop(query);

    expect(usersRepository.findUsersByShopId).toHaveBeenCalledWith(
      query.shopId,
      0,
      20,
      undefined,
      undefined,
      undefined,
    );
  });

  it('should return user details with only the live sessions', async () => {
    const userId = '98f21967-fce6-4ceb-af61-304913f593a7';
    const user = {
      id: userId,
      role: { name: 'user' },
      otps: [{ id: 'otp-1' }],
      orders: [{ id: 'order-1', userId }],
    };
    const sessions = [{ id: 'session-1' }];
    jest
      .mocked(usersRepository.findUserDetailsById)
      .mockResolvedValue(user as any);
    userSessionRepository.findActiveByUserId.mockResolvedValue(sessions);

    const result = await service.getUserDetails(userId);

    expect(usersRepository.findUserDetailsById).toHaveBeenCalledWith(userId);
    expect(userSessionRepository.findActiveByUserId).toHaveBeenCalledWith(
      userId,
    );
    expect(result).toEqual({ ...user, sessions });
  });

  describe('revokeUserSession', () => {
    it('should revoke the session of the user', async () => {
      userSessionRepository.revoke.mockResolvedValue(true);

      await expect(
        service.revokeUserSession('user-1', 'session-1'),
      ).resolves.toEqual({ message: USER_MESSAGES.SESSION_REVOKED });
      expect(userSessionRepository.revoke).toHaveBeenCalledWith(
        'session-1',
        'user-1',
      );
    });

    it('should throw when the user has no such open session', async () => {
      userSessionRepository.revoke.mockResolvedValue(false);

      await expect(
        service.revokeUserSession('user-1', 'session-1'),
      ).rejects.toThrow(new NotFoundException(USER_MESSAGES.SESSION_NOT_FOUND));
    });
  });
});
