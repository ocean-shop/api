import { Test, TestingModule } from '@nestjs/testing';
import { SessionsClientController } from './sessions-client.controller';
import { SessionsClientService } from '../../../../services/sessions-client/sessions-client.service';
import { JwtAuthGuard } from '../../../../guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../guards/roles/roles.guard';
import { AuthenticatedRequest } from '../../../../models/auth-request.models';

describe('SessionsClientController', () => {
  let controller: SessionsClientController;
  let service: {
    listSessions: jest.Mock;
    revokeSession: jest.Mock;
    revokeOtherSessions: jest.Mock;
  };

  const sessionId = '5d0f2b6e-8c4a-4c55-9a51-6f2f1c1e9a10';
  const request = {
    user: {
      sub: 'user-id',
      sid: 'current-id',
      email: null,
      role: 'user',
      mobileNumber: null,
    },
  } as AuthenticatedRequest;

  beforeEach(async () => {
    service = {
      listSessions: jest.fn(),
      revokeSession: jest.fn(),
      revokeOtherSessions: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SessionsClientController],
      providers: [{ provide: SessionsClientService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .compile();

    controller = module.get<SessionsClientController>(SessionsClientController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list the sessions of the requester', async () => {
    service.listSessions.mockResolvedValue([]);

    await expect(controller.listSessions(request)).resolves.toEqual([]);
    expect(service.listSessions).toHaveBeenCalledWith(request.user);
  });

  it('should revoke the other sessions of the requester', async () => {
    const message = { message: 'done' };
    service.revokeOtherSessions.mockResolvedValue(message);

    await expect(controller.revokeOtherSessions(request)).resolves.toBe(
      message,
    );
    expect(service.revokeOtherSessions).toHaveBeenCalledWith(request.user);
  });

  it('should revoke one session of the requester', async () => {
    const message = { message: 'done' };
    service.revokeSession.mockResolvedValue(message);

    await expect(controller.revokeSession(sessionId, request)).resolves.toBe(
      message,
    );
    expect(service.revokeSession).toHaveBeenCalledWith(sessionId, request.user);
  });
});
