import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ClientShopService } from './client-shop.service';
import { AuthClientRepository } from '../../repositories/auth-client/auth-client.repository';

describe('ClientShopService', () => {
  let service: ClientShopService;
  let authClientRepository: {
    shopExists: jest.Mock;
    bindUserToShop: jest.Mock;
  };
  let eventEmitter: { emit: jest.Mock };

  const user = {
    id: 'user-1',
    email: 'client@example.com',
    mobileNumber: null,
  } as any;

  beforeEach(async () => {
    authClientRepository = {
      shopExists: jest.fn().mockResolvedValue(true),
      bindUserToShop: jest.fn().mockResolvedValue(false),
    };
    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientShopService,
        { provide: AuthClientRepository, useValue: authClientRepository },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<ClientShopService>(ClientShopService);
  });

  describe('assertShopExists', () => {
    it('should pass for an existing shop', async () => {
      await expect(service.assertShopExists('shop-1')).resolves.toBeUndefined();

      expect(authClientRepository.shopExists).toHaveBeenCalledWith('shop-1');
    });

    it('should throw NotFoundException for an unknown shop', async () => {
      authClientRepository.shopExists.mockResolvedValue(false);

      await expect(service.assertShopExists('shop-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('bindUserToShop', () => {
    it('should emit customer registered for a client new to the shop', async () => {
      authClientRepository.bindUserToShop.mockResolvedValue(true);

      await service.bindUserToShop(user, 'shop-1');

      expect(authClientRepository.bindUserToShop).toHaveBeenCalledWith(
        'user-1',
        'shop-1',
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith('customer.registered', {
        shopId: 'shop-1',
        userId: 'user-1',
        email: 'client@example.com',
        mobileNumber: null,
      });
    });

    it('should not emit for a returning client', async () => {
      await service.bindUserToShop(user, 'shop-1');

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });
});
