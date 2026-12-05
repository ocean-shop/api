import { Test, TestingModule } from '@nestjs/testing';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { GoogleTokenVerifierService } from './google-token-verifier.service';

jest.mock('google-auth-library');

describe('GoogleTokenVerifierService', () => {
  let service: GoogleTokenVerifierService;
  let configService: { get: jest.Mock };
  let verifyIdToken: jest.Mock;

  const payload = {
    sub: 'google-sub',
    email: 'Client@Example.com',
    email_verified: true,
    name: 'Taras',
    nonce: 'nonce-1',
  };

  beforeEach(async () => {
    verifyIdToken = jest.fn().mockResolvedValue({ getPayload: () => payload });
    jest
      .mocked(OAuth2Client)
      .mockImplementation(() => ({ verifyIdToken }) as any);
    configService = { get: jest.fn().mockReturnValue('web.id, ios.id') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GoogleTokenVerifierService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<GoogleTokenVerifierService>(
      GoogleTokenVerifierService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should map a valid token to a profile', async () => {
    const result = await service.verify('id-token', 'nonce-1');

    expect(result).toEqual({
      provider: 'google',
      providerUserId: 'google-sub',
      email: 'client@example.com',
      isEmailVerified: true,
      fullName: 'Taras',
    });
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'id-token',
      audience: ['web.id', 'ios.id'],
    });
  });

  it('should map missing email and name to null and unverified', async () => {
    verifyIdToken.mockResolvedValue({
      getPayload: () => ({ sub: 'google-sub', nonce: 'nonce-1' }),
    });

    const result = await service.verify('id-token', 'nonce-1');

    expect(result).toEqual({
      provider: 'google',
      providerUserId: 'google-sub',
      email: null,
      isEmailVerified: false,
      fullName: null,
    });
  });

  it('should throw ServiceUnavailableException when no client id is configured', async () => {
    configService.get.mockReturnValue(undefined);

    await expect(service.verify('id-token', 'nonce-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('should throw UnauthorizedException when Google rejects the token', async () => {
    verifyIdToken.mockRejectedValue(new Error('Wrong recipient'));

    await expect(service.verify('id-token', 'nonce-1')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should throw UnauthorizedException when the ticket has no payload', async () => {
    verifyIdToken.mockResolvedValue({ getPayload: () => undefined });

    await expect(service.verify('id-token', 'nonce-1')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should throw UnauthorizedException when the nonce does not match', async () => {
    await expect(service.verify('id-token', 'other-nonce')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
