import { Test, TestingModule } from '@nestjs/testing';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { generateKeyPairSync } from 'crypto';
import { AppleTokenVerifierService } from './apple-token-verifier.service';
import { AppleKeysService } from '../apple-keys/apple-keys.service';

describe('AppleTokenVerifierService', () => {
  let service: AppleTokenVerifierService;
  let configService: { get: jest.Mock };
  let jwtService: { decode: jest.Mock; verifyAsync: jest.Mock };
  let appleKeysService: { getPublicKey: jest.Mock };

  const claims = {
    sub: 'apple-sub',
    email: 'Relay@PrivateRelay.AppleId.com',
    email_verified: 'true',
    nonce: 'nonce-1',
  };

  beforeEach(async () => {
    configService = { get: jest.fn().mockReturnValue('web.id,bundle.id') };
    jwtService = {
      decode: jest.fn().mockReturnValue({ header: { kid: 'kid-1' } }),
      verifyAsync: jest.fn().mockResolvedValue(claims),
    };
    appleKeysService = {
      getPublicKey: jest.fn().mockResolvedValue('public-pem'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppleTokenVerifierService,
        { provide: ConfigService, useValue: configService },
        { provide: JwtService, useValue: jwtService },
        { provide: AppleKeysService, useValue: appleKeysService },
      ],
    }).compile();

    service = module.get<AppleTokenVerifierService>(AppleTokenVerifierService);
  });

  it('should map a valid token to a profile', async () => {
    const result = await service.verify('id-token', 'nonce-1');

    expect(result).toEqual({
      provider: 'apple',
      providerUserId: 'apple-sub',
      email: 'relay@privaterelay.appleid.com',
      isEmailVerified: true,
      fullName: null,
    });
    expect(appleKeysService.getPublicKey).toHaveBeenCalledWith('kid-1');
    expect(jwtService.verifyAsync).toHaveBeenCalledWith('id-token', {
      secret: 'public-pem',
      algorithms: ['RS256'],
      issuer: 'https://appleid.apple.com',
      audience: ['web.id', 'bundle.id'],
    });
  });

  it('should map a token without email to a null, unverified email', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'apple-sub',
      nonce: 'nonce-1',
    });

    const result = await service.verify('id-token', 'nonce-1');

    expect(result.email).toBeNull();
    expect(result.isEmailVerified).toBe(false);
  });

  it('should throw ServiceUnavailableException when no client id is configured', async () => {
    configService.get.mockReturnValue('');

    await expect(service.verify('id-token', 'nonce-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('should throw UnauthorizedException when the token has no key id', async () => {
    jwtService.decode.mockReturnValue(null);

    await expect(service.verify('id-token', 'nonce-1')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(appleKeysService.getPublicKey).not.toHaveBeenCalled();
  });

  it('should pass on a key lookup failure unchanged', async () => {
    appleKeysService.getPublicKey.mockRejectedValue(
      new ServiceUnavailableException(),
    );

    await expect(service.verify('id-token', 'nonce-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('should throw UnauthorizedException when the signature or claims are invalid', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));

    await expect(service.verify('id-token', 'nonce-1')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should throw UnauthorizedException when the nonce does not match', async () => {
    await expect(service.verify('id-token', 'other-nonce')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  describe('with a real JwtService holding the app HS secret', () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
    });
    const publicPem = publicKey
      .export({ type: 'spki', format: 'pem' })
      .toString();
    const appJwtService = new JwtService({ secret: 'app-hs-secret' });

    const signAppleToken = (overrides: Record<string, unknown> = {}): string =>
      appJwtService.sign(
        {
          sub: 'apple-sub',
          nonce: 'nonce-1',
          iss: 'https://appleid.apple.com',
          aud: 'web.id',
          ...overrides,
        },
        {
          secret: privateKey.export({ type: 'pkcs8', format: 'pem' }),
          algorithm: 'RS256',
          keyid: 'kid-1',
          expiresIn: '5m',
        },
      );

    let realService: AppleTokenVerifierService;

    beforeEach(async () => {
      appleKeysService.getPublicKey.mockResolvedValue(publicPem);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          AppleTokenVerifierService,
          { provide: ConfigService, useValue: configService },
          { provide: JwtService, useValue: appJwtService },
          { provide: AppleKeysService, useValue: appleKeysService },
        ],
      }).compile();

      realService = module.get<AppleTokenVerifierService>(
        AppleTokenVerifierService,
      );
    });

    it('should verify an RS256 token signed by the Apple key', async () => {
      const result = await realService.verify(signAppleToken(), 'nonce-1');

      expect(result.providerUserId).toBe('apple-sub');
      expect(appleKeysService.getPublicKey).toHaveBeenCalledWith('kid-1');
    });

    it('should reject a token for another audience', async () => {
      await expect(
        realService.verify(signAppleToken({ aud: 'other.app' }), 'nonce-1'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject an HS256 token signed with the app secret', async () => {
      const forged = appJwtService.sign(
        { sub: 'apple-sub', nonce: 'nonce-1' },
        {
          header: { alg: 'HS256', kid: 'kid-1' },
          issuer: 'https://appleid.apple.com',
          audience: 'web.id',
        },
      );

      await expect(realService.verify(forged, 'nonce-1')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
