import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UA_PHONE_SUBSCRIBER_DIGITS } from '../../../../user/constants/phone.constants';
import { Coupon } from '../../../entities/coupon.entity';
import { OrderStatus } from '../../../entities/enums/order.enum';
import { Order } from '../../../entities/order.entity';
import { OrderCustomer } from '../../../models/order.models';
import { toPhoneSubscriberDigits } from '../../../helpers/coupon/coupon.helpers';

@Injectable()
export class CouponClientRepository {
  constructor(
    @InjectRepository(Coupon)
    private readonly repository: Repository<Coupon>,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  /** `code` must already be normalized (upper-cased). */
  async findByShopIdAndCode(
    shopId: string,
    code: string,
  ): Promise<Coupon | null> {
    return this.repository.findOne({ where: { shopId, code } });
  }

  /**
   * Non-cancelled orders with the coupon placed by the same user or the same
   * phone (any spelling), so a guest and a logged-in customer share a limit.
   */
  async countCustomerUsages(
    couponId: string,
    customer: OrderCustomer,
  ): Promise<number> {
    const conditions: string[] = [];

    if (customer.userId) {
      conditions.push('o.userId = :userId');
    }

    if (customer.phoneNumber) {
      conditions.push(
        `RIGHT(regexp_replace(o.phoneNumber, '[^0-9]', '', 'g'), :phoneDigitsCount) = :phoneDigits`,
      );
    }

    if (conditions.length === 0) {
      return 0;
    }

    return this.orderRepository
      .createQueryBuilder('o')
      .where('o.couponId = :couponId', { couponId })
      .andWhere('o.status <> :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      })
      .andWhere(`(${conditions.join(' OR ')})`, {
        userId: customer.userId,
        phoneDigitsCount: UA_PHONE_SUBSCRIBER_DIGITS,
        phoneDigits: customer.phoneNumber
          ? toPhoneSubscriberDigits(customer.phoneNumber)
          : null,
      })
      .getCount();
  }
}
