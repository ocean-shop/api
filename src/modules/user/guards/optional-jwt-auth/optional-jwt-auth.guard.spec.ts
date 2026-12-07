import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthenticatedRequest } from '../../models/auth-request.models';
import { UserRepository } from '../../repositories/user/user.repository';
import { UserSessionRepository } from '../../repositories/user-session/user-session.repository';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

const contextFor = (request: Partial<AuthenticatedRequest>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('OptionalJwtAuthGuard', () => {
  let guard: OptionalJwtAuthGuard;
  let jwtService: { verifyAsync: jest.Mock };
  let userRepository: { findAuthState: jest.Mock };

  beforeEach(async () => {
    jwtService = { verifyAsync: jest.fn() };
    userRepository = {
      findAuthState: jest
        .fn()
        .mockResolvedValue({ isActive: true, role: 'user' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OptionalJwtAuthGuard,
        { provide: JwtService, useValue: jwtService },
        { provide: UserRepository, useValue: userRepository },
        {
          provide: UserSessionRepository,
          useValue: { isActive: jest.fn().mockResolvedValue(true) },
        },
      ],
    }).compile();

    guard = module.get<OptionalJwtAuthGuard>(OptionalJwtAuthGuard);
  });

  it('should let a guest through without a user', async () => {
    const request: Partial<AuthenticatedRequest> = { headers: {} };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);

    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
    expect(request.user).toBeUndefined();
  });

  it('should attach the user when a valid token is sent', async () => {
    const payload = {
      sub: 'user-1',
      role: 'user',
      type: 'access',
      sid: 'session-1',
    };
    jwtService.verifyAsync.mockResolvedValue(payload);
    const request: Partial<AuthenticatedRequest> = {
      headers: { authorization: 'Bearer token-123' },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);

    expect(jwtService.verifyAsync).toHaveBeenCalledWith('token-123');
    expect(request.user).toEqual(payload);
  });

  it('should reject an invalid token instead of treating it as a guest', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    const request: Partial<AuthenticatedRequest> = {
      headers: { authorization: 'Bearer expired' },
    };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
