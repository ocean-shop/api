import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NOTIFICATION_EVENTS } from '../../../notifications/constants/notification.constants';
import { CustomerRegisteredEvent } from '../../../notifications/models/notification.models';
import { SHOP_MESSAGES } from '../../../catalog/constants/shop-messages.constants';
import { User } from '../../entities/user.entity';
import { AuthClientRepository } from '../../repositories/auth-client/auth-client.repository';

/** Shop membership steps shared by every client sign-in flow (OTP, Google, Facebook). */
@Injectable()
export class ClientShopService {
  constructor(
    private readonly authClientRepository: AuthClientRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async assertShopExists(shopId: string): Promise<void> {
    const exists = await this.authClientRepository.shopExists(shopId);
    if (!exists) {
      throw new NotFoundException(SHOP_MESSAGES.NOT_FOUND);
    }
  }

  /**
   * Binds the client to the shop. "New customer" means new to this shop: a
   * user already registered in another shop still shows up for this shop's admins.
   */
  async bindUserToShop(user: User, shopId: string): Promise<void> {
    const isNewCustomer = await this.authClientRepository.bindUserToShop(
      user.id,
      shopId,
    );

    if (isNewCustomer) {
      this.emitCustomerRegistered(user, shopId);
    }
  }

  private emitCustomerRegistered(user: User, shopId: string): void {
    const event: CustomerRegisteredEvent = {
      shopId,
      userId: user.id,
      email: user.email,
      mobileNumber: user.mobileNumber,
    };

    this.eventEmitter.emit(NOTIFICATION_EVENTS.CUSTOMER_REGISTERED, event);
  }
}
