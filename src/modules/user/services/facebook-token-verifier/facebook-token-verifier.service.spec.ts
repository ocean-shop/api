import { Test, TestingModule } from '@nestjs/testing';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { FacebookTokenVerifierService } from './facebook-token-verifier.service';

describe('FacebookTokenVerifierService', () => {
  let service: FacebookTokenVerifierService;
  let configService: { get: jest.Mock };
  let fetchMock: jest.Mock;
  const originalFetch = global.fetch;

  const config: Record<string, string | undefined> = {
    FACEBOOK_APP_ID: 'app-1',
    FACEBOOK_APP_SECRET: 'secret-1',
  };

  const jsonResponse = (body: unknown, ok = true, status = 200): unknown => ({
    ok,
    status,
    json: jest.fn().mockResolvedValue(body),
  });

  const debugTokenBody = {
    data: { app_id: 'app-1', user_id: 'fb-user', is_valid: true },
  };
  const meBody = {
    id: 'fb-user',
    name: ' Taras ',
    email: 'Client@Example.com',
  };

  const calledUrl = (call: number): URL =>
    new URL(fetchMock.mock.calls[call][0] as string);

  beforeEach(async () => {
    fetchMock = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse(debugTokenBody))
      .mockResolvedValueOnce(jsonResponse(meBody));
    global.fetch = fetchMock;
    configService = { get: jest.fn((key: string) => config[key]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FacebookTokenVerifierService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<FacebookTokenVerifierService>(
      FacebookTokenVerifierService,
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  it('should map a valid token to an unverified-email profile', async () => {
    const result = await service.verify('user-token');

    expect(result).toEqual({
      provider: 'facebook',
      providerUserId: 'fb-user',
      email: 'client@example.com',
      isEmailVerified: false,
      fullName: 'Taras',
    });
  });

  it('should check the token with the app access token', async () => {
    await service.verify('user-token');

    const url = calledUrl(0);
    expect(url.pathname).toBe('/v24.0/debug_token');
    expect(url.searchParams.get('input_token')).toBe('user-token');
    expect(url.searchParams.get('access_token')).toBe('app-1|secret-1');
  });

  it('should read the profile with an appsecret proof', async () => {
    await service.verify('user-token');

    const url = calledUrl(1);
    expect(url.pathname).toBe('/v24.0/me');
    expect(url.searchParams.get('fields')).toBe('id,name,email');
    expect(url.searchParams.get('access_token')).toBe('user-token');
    expect(url.searchParams.get('appsecret_proof')).toBe(
      createHmac('sha256', 'secret-1').update('user-token').digest('hex'),
    );
  });

  it('should map a phone-only account to a null email', async () => {
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(debugTokenBody))
      .mockResolvedValueOnce(jsonResponse({ id: 'fb-user' }));

    const result = await service.verify('user-token');

    expect(result.email).toBeNull();
    expect(result.fullName).toBeNull();
  });

  it('should throw ServiceUnavailableException when the app is not configured', async () => {
    configService.get.mockImplementation((key: string) =>
      key === 'FACEBOOK_APP_SECRET' ? ' ' : config[key],
    );

    await expect(service.verify('user-token')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('should reject a token issued to another app', async () => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: { app_id: 'other-app', user_id: 'fb-user', is_valid: true },
      }),
    );

    await expect(service.verify('user-token')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should reject an invalid or expired token', async () => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: { app_id: 'app-1', is_valid: false } }),
    );

    await expect(service.verify('user-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should reject a profile of another user', async () => {
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(debugTokenBody))
      .mockResolvedValueOnce(jsonResponse({ id: 'someone-else' }));

    await expect(service.verify('user-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should treat a Graph API error reply as an invalid token', async () => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, false, 400));

    await expect(service.verify('user-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should throw ServiceUnavailableException when Facebook is unreachable', async () => {
    fetchMock.mockReset();
    fetchMock.mockRejectedValueOnce(new Error('timeout'));

    await expect(service.verify('user-token')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('should handle a non-Error network failure', async () => {
    fetchMock.mockReset();
    fetchMock.mockRejectedValueOnce('network down');

    await expect(service.verify('user-token')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
