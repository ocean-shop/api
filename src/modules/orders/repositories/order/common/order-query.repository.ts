import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { Coupon } from '../../../entities/coupon.entity';
import { Order } from '../../../entities/order.entity';
import { PaginatedResult } from '../../../../../core/response/models/response.models';
import { COUPON_MESSAGES } from '../../../constants/coupon-messages.constants';
import { ORDER_MESSAGES } from '../../../constants/order-messages.constants';

export abstract class OrderQueryRepository {
  protected constructor(protected readonly repository: Repository<Order>) {}

  async findById(id: string): Promise<Order> {
    const order = await this.repository.findOne({
      where: { id },
      relations: {
        items: {
          product: true,
          variation: true,
        },
        user: true,
      },
    });

    if (!order) {
      throw new NotFoundException(ORDER_MESSAGES.NOT_FOUND);
    }

    return order;
  }

  async findAllByShopIdAndUserId(
    shopId: string,
    userId: string,
    skip: number,
    take: number,
  ): Promise<PaginatedResult<Order>> {
    const [items, total] = await this.repository.findAndCount({
      where: { shopId, userId },
      relations: {
        items: {
          product: true,
          variation: true,
        },
        user: true,
      },
      order: { createdAt: 'DESC' },
      skip,
      take,
    });

    return { items, total };
  }

  async save(order: Order): Promise<Order> {
    return this.repository.save(order);
  }

  /**
   * Saves the order and moves its coupon's `used_count` by `couponUsageDelta`
   * in one transaction, so a cancel can't release a use without being saved.
   */
  async saveWithCouponUsage(
    order: Order,
    couponUsageDelta: number,
  ): Promise<Order> {
    if (!order.couponId || couponUsageDelta === 0) {
      return this.save(order);
    }

    const couponId = order.couponId;

    return this.repository.manager.transaction(async (manager) => {
      const saved = await manager.save(Order, order);
      await this.adjustCouponUsage(manager, couponId, couponUsageDelta);
      return saved;
    });
  }

  /** Never below zero, and never limited: an admin may restore an order. */
  protected async adjustCouponUsage(
    manager: EntityManager,
    couponId: string,
    delta: number,
  ): Promise<void> {
    await manager
      .createQueryBuilder()
      .update(Coupon)
      .set({ usedCount: () => 'GREATEST(used_count + :delta, 0)' })
      .where('id = :couponId', { couponId })
      .setParameter('delta', delta)
      .execute();
  }

  /**
   * Takes one use in a single conditional UPDATE, so two concurrent orders
   * can't both take the last use. Throwing rolls the order back.
   */
  protected async claimCoupon(
    manager: EntityManager,
    couponId: string,
  ): Promise<void> {
    const result = await manager
      .createQueryBuilder()
      .update(Coupon)
      .set({ usedCount: () => 'used_count + 1' })
      .where('id = :couponId', { couponId })
      .andWhere('is_active = true')
      .andWhere('(usage_limit IS NULL OR used_count < usage_limit)')
      .execute();

    if (!result.affected) {
      throw new BadRequestException(COUPON_MESSAGES.USAGE_LIMIT_REACHED);
    }
  }
}
