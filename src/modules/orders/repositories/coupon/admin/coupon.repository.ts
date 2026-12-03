import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginatedResult } from '../../../../../core/response/models/response.models';
import { COUPON_MESSAGES } from '../../../constants/coupon-messages.constants';
import { Coupon } from '../../../entities/coupon.entity';
import { Order } from '../../../entities/order.entity';
import { CouponFilters } from '../../../models/coupon.models';

@Injectable()
export class CouponRepository {
  constructor(
    @InjectRepository(Coupon)
    private readonly repository: Repository<Coupon>,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  async findAllPaginated(
    filters: CouponFilters,
    skip: number,
    take: number,
  ): Promise<PaginatedResult<Coupon>> {
    const query = this.repository
      .createQueryBuilder('coupon')
      .where('coupon.shopId = :shopId', { shopId: filters.shopId })
      .orderBy('coupon.createdAt', 'DESC')
      .addOrderBy('coupon.id', 'ASC')
      .skip(skip)
      .take(take);

    if (filters.search) {
      query.andWhere('coupon.code ILIKE :search', {
        search: `%${filters.search}%`,
      });
    }

    if (filters.isActive !== undefined) {
      query.andWhere('coupon.isActive = :isActive', {
        isActive: filters.isActive,
      });
    }

    const [items, total] = await query.getManyAndCount();

    return { items, total };
  }

  async findById(id: string): Promise<Coupon> {
    const coupon = await this.repository.findOne({ where: { id } });

    if (!coupon) {
      throw new NotFoundException(COUPON_MESSAGES.NOT_FOUND);
    }

    return coupon;
  }

  /** Any order, cancelled included, keeps the coupon in its history. */
  async existsInOrders(id: string): Promise<boolean> {
    return this.orderRepository.exists({ where: { couponId: id } });
  }

  create(payload: Partial<Coupon>): Coupon {
    return this.repository.create(payload);
  }

  async save(coupon: Coupon): Promise<Coupon> {
    return this.repository.save(coupon);
  }

  async remove(coupon: Coupon): Promise<Coupon> {
    return this.repository.remove(coupon);
  }
}
