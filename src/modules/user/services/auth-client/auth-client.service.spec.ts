import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AuthClientService } from './auth-client.service';
import { AuthService } from '../auth/auth.service';
import { RequestOtpService } from '../request-otp/request-otp.service';
import { UserSessionService } from '../user-session/user-session.service';
import { ClientShopService } from '../client-shop/client-shop.service';
import { AuthClientRepository } from '../../repositories/auth-client/auth-client.repository';
import { OtpPurpose } from '../../entities/enums/auth-otp.enum';

describe('AuthClientService', () => {
  let service: AuthClientService;
  let authClientRepository: any;
  let authService: any;
  let requestOtpService: any;
  let userSessionService: any;
  let eventEmitter: any;

  beforeEach(async () => {
    authClientRepository = {
      findByEmailOrPhone: jest.fn().mockResolvedValue(null),
      findRoleByName: jest
        .fn()
        .mockResolvedValue({ id: 'role-user', name: 'user' }),
      createUser: jest
        .fn()
        .mockImplementation((payload) =>
          Promise.resolve({ id: 'new-uuid', ...payload }),
        ),
      shopExists: jest.fn().mockResolvedValue(true),
      bindUserToShop: jest.fn().mockResolvedValue(false),
    };

    eventEmitter = { emit: jest.fn() };

    authService = {
      checkActiveOtpRequest: jest.fn(),
      isUserVerified: jest.fn(),
      findAndValidateLatestOtp: jest.fn(),
      consumeOtp: jest.fn().mockResolvedValue(undefined),
      verifyUserIfRegistered: jest.fn().mockResolvedValue(undefined),
    };

    requestOtpService = {
      createAndSendOtp: jest.fn().mockResolvedValue(undefined),
    };

    userSessionService = {
      startSession: jest.fn().mockResolvedValue({
        accessToken: 'access',
        refreshToken: 'refresh',
        user: {
          id: 'uuid',
          email: 'client@example.com',
          mobileNumber: null,
          role: 'user',
        },
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthClientService,
        { provide: AuthClientRepository, useValue: authClientRepository },
        { provide: AuthService, useValue: authService },
        { provide: RequestOtpService, useValue: requestOtpService },
        { provide: UserSessionService, useValue: userSessionService },
        { provide: EventEmitter2, useValue: eventEmitter },
        ClientShopService,
      ],
    }).compile();

    service = module.get<AuthClientService>(AuthClientService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('requestOtp', () => {
    it('should throw BadRequestException if login is neither email nor phone', async () => {
      await expect(
        service.requestOtp({ login: 'not-a-contact' }),
      ).rejects.toThrow(BadRequestException);
      expect(authClientRepository.findByEmailOrPhone).not.toHaveBeenCalled();
    });

    it('should send LOGIN OTP by email to an existing verified client', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue({
        id: 'uuid',
        isActive: true,
        role: { name: 'user' },
      });
      authService.isUserVerified.mockReturnValue(true);

      const result = await service.requestOtp({ login: 'client@example.com' });

      expect(authClientRepository.findByEmailOrPhone).toHaveBeenCalledWith(
        'client@example.com',
        undefined,
      );
      expect(authService.checkActiveOtpRequest).toHaveBeenCalledWith('uuid');
      expect(requestOtpService.createAndSendOtp).toHaveBeenCalledWith(
        'uuid',
        'client@example.com',
        undefined,
        OtpPurpose.LOGIN,
        null,
      );
      expect(authClientRepository.createUser).not.toHaveBeenCalled();
      expect(result).toEqual({ message: 'OTP-код успішно надіслано' });
    });

    it('should pass the shop to the OTP email when the storefront sends it', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue({
        id: 'uuid',
        isActive: true,
        role: { name: 'user' },
      });
      authService.isUserVerified.mockReturnValue(true);

      await service.requestOtp({
        login: 'client@example.com',
        shopId: 'shop-uuid',
      });

      expect(requestOtpService.createAndSendOtp).toHaveBeenCalledWith(
        'uuid',
        'client@example.com',
        undefined,
        OtpPurpose.LOGIN,
        'shop-uuid',
      );
    });

    it('should send REGISTER OTP to an existing unverified client', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue({
        id: 'uuid',
        isActive: true,
        role: { name: 'user' },
      });
      authService.isUserVerified.mockReturnValue(false);

      await service.requestOtp({ login: '+380991112233' });

      expect(authClientRepository.findByEmailOrPhone).toHaveBeenCalledWith(
        undefined,
        '+380991112233',
      );
      expect(requestOtpService.createAndSendOtp).toHaveBeenCalledWith(
        'uuid',
        undefined,
        '+380991112233',
        OtpPurpose.REGISTER,
        null,
      );
    });

    it('should throw ForbiddenException if client is blocked', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue({
        id: 'uuid',
        isActive: false,
        role: { name: 'user' },
      });

      await expect(
        service.requestOtp({ login: 'client@example.com' }),
      ).rejects.toThrow(ForbiddenException);
      expect(requestOtpService.createAndSendOtp).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if existing user is not a client', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue({
        id: 'uuid',
        isActive: true,
        role: { name: 'admin' },
      });

      await expect(
        service.requestOtp({ login: 'admin@example.com' }),
      ).rejects.toThrow(new BadRequestException('Доступ заборонено'));
      expect(requestOtpService.createAndSendOtp).not.toHaveBeenCalled();
    });

    it('should create a new client and send REGISTER OTP by phone', async () => {
      const result = await service.requestOtp({ login: '0991112233' });

      expect(authClientRepository.findRoleByName).toHaveBeenCalledWith('user');
      expect(authClientRepository.createUser).toHaveBeenCalledWith({
        email: null,
        mobileNumber: '0991112233',
        isActive: true,
        isEmailVerified: false,
        isMobileVerified: false,
        role: { id: 'role-user', name: 'user' },
      });
      expect(requestOtpService.createAndSendOtp).toHaveBeenCalledWith(
        'new-uuid',
        undefined,
        '0991112233',
        OtpPurpose.REGISTER,
        null,
      );
      expect(result).toEqual({ message: 'OTP-код успішно надіслано' });
    });

    it('should throw BadRequestException if client role is missing', async () => {
      authClientRepository.findRoleByName.mockResolvedValue(null);

      await expect(
        service.requestOtp({ login: 'new@example.com' }),
      ).rejects.toThrow(BadRequestException);
      expect(authClientRepository.createUser).not.toHaveBeenCalled();
    });
  });

  describe('verifyOtp', () => {
    const client = {
      id: 'uuid',
      email: 'client@example.com',
      mobileNumber: null,
      isActive: true,
      role: { name: 'user' },
    };
    const latestOtp = { id: 'otp-id', purpose: OtpPurpose.LOGIN };

    beforeEach(() => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue(client);
      authService.findAndValidateLatestOtp.mockResolvedValue(latestOtp);
    });

    it('should emit customer registered when the client joins the shop for the first time', async () => {
      authClientRepository.bindUserToShop.mockResolvedValue(true);

      await service.verifyOtp({
        login: 'client@example.com',
        code: '1234',
        shopId: 'shop-1',
      });

      expect(eventEmitter.emit).toHaveBeenCalledWith('customer.registered', {
        shopId: 'shop-1',
        userId: 'uuid',
        email: 'client@example.com',
        mobileNumber: null,
      });
    });

    it('should not emit customer registered for a returning client', async () => {
      await service.verifyOtp({
        login: 'client@example.com',
        code: '1234',
        shopId: 'shop-1',
      });

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should verify OTP, save session and return tokens for a client', async () => {
      const result = await service.verifyOtp(
        { login: 'client@example.com', code: '1234', shopId: 'shop-1' },
        'agent',
        '127.0.0.1',
      );

      expect(authClientRepository.shopExists).toHaveBeenCalledWith('shop-1');
      expect(authService.consumeOtp).toHaveBeenCalledWith('1234', latestOtp);
      expect(authClientRepository.bindUserToShop).toHaveBeenCalledWith(
        'uuid',
        'shop-1',
      );
      expect(authService.verifyUserIfRegistered).toHaveBeenCalledWith(
        latestOtp,
        client,
        'client@example.com',
        undefined,
      );
      expect(userSessionService.startSession).toHaveBeenCalledWith(client, {
        userAgent: 'agent',
        ipAddress: '127.0.0.1',
      });
      expect(result).toEqual({
        accessToken: 'access',
        refreshToken: 'refresh',
        user: {
          id: 'uuid',
          email: 'client@example.com',
          mobileNumber: null,
          role: 'user',
        },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue(null);

      await expect(
        service.verifyOtp({
          login: '+380991112233',
          code: '1234',
          shopId: 'shop-1',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(authService.findAndValidateLatestOtp).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if user is not a client', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue({
        ...client,
        role: { name: 'admin' },
      });

      await expect(
        service.verifyOtp({
          login: 'admin@example.com',
          code: '1234',
          shopId: 'shop-1',
        }),
      ).rejects.toThrow(new BadRequestException('Доступ заборонено'));
      expect(authService.findAndValidateLatestOtp).not.toHaveBeenCalled();
      expect(userSessionService.startSession).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if client is blocked', async () => {
      authClientRepository.findByEmailOrPhone.mockResolvedValue({
        ...client,
        isActive: false,
      });

      await expect(
        service.verifyOtp({
          login: 'client@example.com',
          code: '1234',
          shopId: 'shop-1',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(userSessionService.startSession).not.toHaveBeenCalled();
    });

    it('should not issue tokens if OTP code is invalid', async () => {
      authService.consumeOtp.mockRejectedValue(
        new BadRequestException('Неправильний OTP-код'),
      );

      await expect(
        service.verifyOtp({
          login: 'client@example.com',
          code: '0000',
          shopId: 'shop-1',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(authClientRepository.bindUserToShop).not.toHaveBeenCalled();
      expect(userSessionService.startSession).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException before consuming OTP if shop does not exist', async () => {
      authClientRepository.shopExists.mockResolvedValue(false);

      await expect(
        service.verifyOtp({
          login: 'client@example.com',
          code: '1234',
          shopId: 'missing-shop',
        }),
      ).rejects.toThrow(new NotFoundException('Магазин не знайдено'));
      expect(authService.findAndValidateLatestOtp).not.toHaveBeenCalled();
      expect(authClientRepository.bindUserToShop).not.toHaveBeenCalled();
      expect(userSessionService.startSession).not.toHaveBeenCalled();
    });
  });
});
