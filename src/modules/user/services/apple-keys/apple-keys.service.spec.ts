import { Test, TestingModule } from '@nestjs/testing';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { generateKeyPairSync } from 'crypto';
import { AppleKeysService } from './apple-keys.service';

describe('AppleKeysService', () => {
  let service: AppleKeysService;
  let fetchMock: jest.Mock;
  const originalFetch = global.fetch;

  const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'kid-1' };
  const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

  const okResponse = (body: unknown): unknown => ({
    ok: true,
    status: 200,
    json: jest.fn().mockResolvedValue(body),
  });

  beforeEach(async () => {
    fetchMock = jest.fn().mockResolvedValue(okResponse({ keys: [jwk] }));
    global.fetch = fetchMock;

    const module: TestingModule = await Test.createTestingModule({
      providers: [AppleKeysService],
    }).compile();

    service = module.get<AppleKeysService>(AppleKeysService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('should fetch the keys and return the PEM for a kid', async () => {
    const result = await service.getPublicKey('kid-1');

    expect(result).toBe(pem);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://appleid.apple.com/auth/keys',
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it('should serve known keys from the cache', async () => {
    await service.getPublicKey('kid-1');
    await service.getPublicKey('kid-1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should not refetch for an unknown kid within the minimum interval', async () => {
    await service.getPublicKey('kid-1');

    await expect(service.getPublicKey('forged')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should refetch for an unknown kid after the minimum interval', async () => {
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
    await service.getPublicKey('kid-1');
    fetchMock.mockResolvedValue(
      okResponse({ keys: [{ ...jwk, kid: 'kid-2' }] }),
    );
    clock.mockReturnValue(now + 61 * 1000);

    const result = await service.getPublicKey('kid-2');

    expect(result).toBe(pem);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('should throw UnauthorizedException when Apple returns no keys', async () => {
    fetchMock.mockResolvedValue(okResponse({}));

    await expect(service.getPublicKey('kid-1')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should throw ServiceUnavailableException on a non-OK response', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });

    await expect(service.getPublicKey('kid-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('should throw ServiceUnavailableException when the request fails', async () => {
    fetchMock.mockRejectedValue('network down');

    await expect(service.getPublicKey('kid-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
