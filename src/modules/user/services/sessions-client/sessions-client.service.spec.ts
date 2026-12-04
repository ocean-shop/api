import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SessionsClientService } from './sessions-client.service';
import { UserSessionRepository } from '../../repositories/user-session/user-session.repository';
import { USER_MESSAGES } from '../../constants/user-messages.constants';
import { JwtPayload } from '../../models/auth-request.models';
import { UserSession } from '../../entities/user-session.entity';
import { lookupIpLocation } from '../../helpers/ip-location/ip-location.helpers';

jest.mock('../../helpers/ip-location/ip-location.helpers', () => ({
  lookupIpLocation: jest.fn(),
}));

describe('SessionsClientService', () => {
  let service: SessionsClientService;
  let repository: {
    findActiveByUserId: jest.Mock;
    revoke: jest.Mock;
    revokeAllExcept: jest.Mock;
  };

  const user: JwtPayload = {
    sub: 'user-id',
    sid: 'current-id',
    email: null,
    mobileNumber: null,
    role: 'user',
  };

  beforeEach(async () => {
    repository = {
      findActiveByUserId: jest.fn(),
      revoke: jest.fn(),
      revokeAllExcept: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionsClientService,
        { provide: UserSessionRepository, useValue: repository },
      ],
    }).compile();

    service = module.get<SessionsClientService>(SessionsClientService);
    jest.mocked(lookupIpLocation).mockReset();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listSessions', () => {
    it('should map live sessions and flag the current one', async () => {
      const createdAt = new Date('2026-12-02T07:14:00Z');
      const expiresAt = new Date('2026-12-09T07:14:00Z');
      repository.findActiveByUserId.mockResolvedValue([
        {
          id: 'current-id',
          userAgent: 'agent',
          ipAddress: '93.183.214.27',
          createdAt,
          expiresAt,
        },
        {
          id: 'other-id',
          userAgent: null,
          ipAddress: null,
          createdAt,
          expiresAt,
        },
      ] as UserSession[]);
      jest
        .mocked(lookupIpLocation)
        .mockReturnValueOnce({ countryCode: 'UA', city: 'Lviv' })
        .mockReturnValueOnce(null);

      const result = await service.listSessions(user);

      expect(repository.findActiveByUserId).toHaveBeenCalledWith('user-id');
      expect(result).toEqual([
        {
          id: 'current-id',
          userAgent: 'agent',
          ipAddress: '93.183.214.27',
          location: { countryCode: 'UA', city: 'Lviv' },
          createdAt,
          expiresAt,
          isCurrent: true,
        },
        {
          id: 'other-id',
          userAgent: null,
          ipAddress: null,
          location: null,
          createdAt,
          expiresAt,
          isCurrent: false,
        },
      ]);
    });

    it('should reject a request without a session claim', async () => {
      await expect(
        service.listSessions({ ...user, sid: undefined }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(service.listSessions()).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('revokeSession', () => {
    it('should revoke another session of the user', async () => {
      repository.revoke.mockResolvedValue(true);

      await expect(service.revokeSession('other-id', user)).resolves.toEqual({
        message: USER_MESSAGES.SESSION_REVOKED,
      });
      expect(repository.revoke).toHaveBeenCalledWith('other-id', 'user-id');
    });

    it('should refuse to revoke the current session', async () => {
      await expect(service.revokeSession('current-id', user)).rejects.toThrow(
        BadRequestException,
      );
      expect(repository.revoke).not.toHaveBeenCalled();
    });

    it('should throw when no open session of the user matched', async () => {
      repository.revoke.mockResolvedValue(false);

      await expect(service.revokeSession('foreign-id', user)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('revokeOtherSessions', () => {
    it('should revoke every session but the current one', async () => {
      repository.revokeAllExcept.mockResolvedValue(2);

      await expect(service.revokeOtherSessions(user)).resolves.toEqual({
        message: USER_MESSAGES.OTHER_SESSIONS_REVOKED,
      });
      expect(repository.revokeAllExcept).toHaveBeenCalledWith(
        'user-id',
        'current-id',
      );
    });
  });
});
