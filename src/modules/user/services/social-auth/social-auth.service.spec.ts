import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { SocialAuthService } from './social-auth.service';
import { OauthAccountRepository } from '../../repositories/oauth-account/oauth-account.repository';
import { AuthClientRepository } from '../../repositories/auth-client/auth-client.repository';
import { ClientShopService } from '../client-shop/client-shop.service';
import { UserSessionService } from '../user-session/user-session.service';
import { GoogleTokenVerifierService } from '../google-token-verifier/google-token-verifier.service';
import { FacebookTokenVerifierService } from '../facebook-token-verifier/facebook-token-verifier.service';
import { OauthProfile } from '../../models/oauth.models';

describe('SocialAuthService', () => {
  let service: SocialAuthService;
  let oauthAccountRepository: any;
  let authClientRepository: any;
  let clientShopService: any;
  let userSessionService: any;
  let googleTokenVerifier: any;
  let facebookTokenVerifier: any;

  const client = { userAgent: 'agent', ipAddress: '1.1.1.1' };
  const googleDto = { idToken: 'token', nonce: 'nonce', shopId: 'shop-1' };
  const session = {
    accessToken: 'access',
    refreshToken: 'refresh',
    user: {
      id: 'user-1',
      email: 'client@example.com',
      mobileNumber: null,
      role: 'user',
    },
  };
  const userRole = { id: 'role-user', name: 'user' };

  const buildProfile = (
    overrides: Partial<OauthProfile> = {},
  ): OauthProfile => ({
    provider: 'google',
    providerUserId: 'google-sub',
    email: 'client@example.com',
    isEmailVerified: true,
    fullName: 'Taras',
    ...overrides,
  });

  const buildUser = (overrides: Record<string, unknown> = {}): any => ({
    id: 'user-1',
    email: 'client@example.com',
    isActive: true,
    isEmailVerified: true,
    role: userRole,
    ...overrides,
  });

  beforeEach(async () => {
    oauthAccountRepository = {
      findUserByProvider: jest.fn().mockResolvedValue(null),
      findUserByEmail: jest.fn().mockResolvedValue(null),
      linkAccount: jest.fn().mockResolvedValue(undefined),
      markEmailVerified: jest.fn().mockResolvedValue(undefined),
      createUserWithAccount: jest
        .fn()
        .mockImplementation((payload) =>
          Promise.resolve({ id: 'new-user', ...payload }),
        ),
    };
    authClientRepository = {
      findRoleByName: jest.fn().mockResolvedValue(userRole),
    };
    clientShopService = {
      assertShopExists: jest.fn().mockResolvedValue(undefined),
      bindUserToShop: jest.fn().mockResolvedValue(undefined),
    };
    userSessionService = {
      startSession: jest.fn().mockResolvedValue(session),
    };
    googleTokenVerifier = {
      verify: jest.fn().mockResolvedValue(buildProfile()),
    };
    facebookTokenVerifier = {
      verify: jest.fn().mockResolvedValue(
        buildProfile({
          provider: 'facebook',
          providerUserId: 'fb-user',
          isEmailVerified: false,
        }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SocialAuthService,
        { provide: OauthAccountRepository, useValue: oauthAccountRepository },
        { provide: AuthClientRepository, useValue: authClientRepository },
        { provide: ClientShopService, useValue: clientShopService },
        { provide: UserSessionService, useValue: userSessionService },
        { provide: GoogleTokenVerifierService, useValue: googleTokenVerifier },
        {
          provide: FacebookTokenVerifierService,
          useValue: facebookTokenVerifier,
        },
      ],
    }).compile();

    service = module.get<SocialAuthService>(SocialAuthService);
  });

  describe('signInWithGoogle', () => {
    it('should sign in a user already linked to the Google identity', async () => {
      const user = buildUser();
      oauthAccountRepository.findUserByProvider.mockResolvedValue(user);

      const result = await service.signInWithGoogle(googleDto, client);

      expect(result).toBe(session);
      expect(googleTokenVerifier.verify).toHaveBeenCalledWith('token', 'nonce');
      expect(clientShopService.assertShopExists).toHaveBeenCalledWith('shop-1');
      expect(oauthAccountRepository.findUserByEmail).not.toHaveBeenCalled();
      expect(oauthAccountRepository.linkAccount).not.toHaveBeenCalled();
      expect(clientShopService.bindUserToShop).toHaveBeenCalledWith(
        user,
        'shop-1',
      );
      expect(userSessionService.startSession).toHaveBeenCalledWith(
        user,
        client,
      );
    });

    it('should link an existing user with the same verified email', async () => {
      const user = buildUser({ isEmailVerified: false });
      oauthAccountRepository.findUserByEmail.mockResolvedValue(user);

      await service.signInWithGoogle(googleDto, client);

      expect(oauthAccountRepository.findUserByEmail).toHaveBeenCalledWith(
        'client@example.com',
      );
      expect(oauthAccountRepository.linkAccount).toHaveBeenCalledWith(
        'user-1',
        buildProfile(),
      );
      expect(oauthAccountRepository.markEmailVerified).toHaveBeenCalledWith(
        'user-1',
      );
      expect(user.isEmailVerified).toBe(true);
      expect(
        oauthAccountRepository.createUserWithAccount,
      ).not.toHaveBeenCalled();
      expect(userSessionService.startSession).toHaveBeenCalledWith(
        user,
        client,
      );
    });

    it('should not re-verify an already verified email when linking', async () => {
      oauthAccountRepository.findUserByEmail.mockResolvedValue(buildUser());

      await service.signInWithGoogle(googleDto, client);

      expect(oauthAccountRepository.markEmailVerified).not.toHaveBeenCalled();
    });

    it('should refuse to link by an unverified email', async () => {
      googleTokenVerifier.verify.mockResolvedValue(
        buildProfile({ isEmailVerified: false }),
      );
      oauthAccountRepository.findUserByEmail.mockResolvedValue(buildUser());

      await expect(service.signInWithGoogle(googleDto, client)).rejects.toThrow(
        ConflictException,
      );
      expect(oauthAccountRepository.linkAccount).not.toHaveBeenCalled();
      expect(userSessionService.startSession).not.toHaveBeenCalled();
    });

    it('should not link an admin account found by email', async () => {
      oauthAccountRepository.findUserByEmail.mockResolvedValue(
        buildUser({ role: { name: 'admin' } }),
      );

      await expect(service.signInWithGoogle(googleDto, client)).rejects.toThrow(
        BadRequestException,
      );
      expect(oauthAccountRepository.linkAccount).not.toHaveBeenCalled();
    });

    it('should register a new user when nobody has the email', async () => {
      const result = await service.signInWithGoogle(googleDto, client);

      expect(result).toBe(session);
      expect(authClientRepository.findRoleByName).toHaveBeenCalledWith('user');
      expect(oauthAccountRepository.createUserWithAccount).toHaveBeenCalledWith(
        {
          email: 'client@example.com',
          mobileNumber: null,
          isActive: true,
          isEmailVerified: true,
          isMobileVerified: false,
          role: userRole,
        },
        buildProfile(),
        'Taras',
      );
      expect(clientShopService.bindUserToShop).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'new-user' }),
        'shop-1',
      );
    });

    it('should throw BadRequestException when the user role is missing', async () => {
      authClientRepository.findRoleByName.mockResolvedValue(null);

      await expect(service.signInWithGoogle(googleDto, client)).rejects.toThrow(
        BadRequestException,
      );
      expect(
        oauthAccountRepository.createUserWithAccount,
      ).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when the provider gave no email', async () => {
      googleTokenVerifier.verify.mockResolvedValue(
        buildProfile({ email: null }),
      );

      await expect(service.signInWithGoogle(googleDto, client)).rejects.toThrow(
        BadRequestException,
      );
      expect(oauthAccountRepository.findUserByEmail).not.toHaveBeenCalled();
    });

    it('should refuse a blocked linked user', async () => {
      oauthAccountRepository.findUserByProvider.mockResolvedValue(
        buildUser({ isActive: false }),
      );

      await expect(service.signInWithGoogle(googleDto, client)).rejects.toThrow(
        ForbiddenException,
      );
      expect(clientShopService.bindUserToShop).not.toHaveBeenCalled();
    });

    it('should stop when the shop does not exist', async () => {
      clientShopService.assertShopExists.mockRejectedValue(
        new NotFoundException(),
      );

      await expect(service.signInWithGoogle(googleDto, client)).rejects.toThrow(
        NotFoundException,
      );
      expect(oauthAccountRepository.findUserByProvider).not.toHaveBeenCalled();
    });

    it('should propagate an invalid token error', async () => {
      googleTokenVerifier.verify.mockRejectedValue(new UnauthorizedException());

      await expect(service.signInWithGoogle(googleDto, client)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(clientShopService.assertShopExists).not.toHaveBeenCalled();
    });
  });

  describe('signInWithFacebook', () => {
    const facebookDto = { accessToken: 'fb-token', shopId: 'shop-1' };

    it('should sign in a user already linked to the Facebook identity', async () => {
      const user = buildUser();
      oauthAccountRepository.findUserByProvider.mockResolvedValue(user);

      const result = await service.signInWithFacebook(facebookDto, client);

      expect(result).toBe(session);
      expect(facebookTokenVerifier.verify).toHaveBeenCalledWith('fb-token');
      expect(oauthAccountRepository.findUserByProvider).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: 'facebook',
          providerUserId: 'fb-user',
        }),
      );
      expect(userSessionService.startSession).toHaveBeenCalledWith(
        user,
        client,
      );
    });

    it('should register a new user with an unverified email', async () => {
      await service.signInWithFacebook(facebookDto, client);

      expect(oauthAccountRepository.createUserWithAccount).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'client@example.com',
          isEmailVerified: false,
        }),
        expect.objectContaining({ provider: 'facebook' }),
        'Taras',
      );
    });

    it('should never link an existing account by the Facebook email', async () => {
      oauthAccountRepository.findUserByEmail.mockResolvedValue(buildUser());

      await expect(
        service.signInWithFacebook(facebookDto, client),
      ).rejects.toThrow(ConflictException);
      expect(oauthAccountRepository.linkAccount).not.toHaveBeenCalled();
      expect(
        oauthAccountRepository.createUserWithAccount,
      ).not.toHaveBeenCalled();
      expect(userSessionService.startSession).not.toHaveBeenCalled();
    });

    it('should refuse a Facebook account without email', async () => {
      facebookTokenVerifier.verify.mockResolvedValue(
        buildProfile({
          provider: 'facebook',
          providerUserId: 'fb-user',
          email: null,
          isEmailVerified: false,
        }),
      );

      await expect(
        service.signInWithFacebook(facebookDto, client),
      ).rejects.toThrow(BadRequestException);
      expect(oauthAccountRepository.findUserByEmail).not.toHaveBeenCalled();
    });
  });
});
