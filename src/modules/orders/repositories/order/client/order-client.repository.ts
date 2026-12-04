import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Product } from '../../../../catalog/entities/product.entity';
import { OrderProduct } from '../../../entities/order-product.entity';
import { Order } from '../../../entities/order.entity';
import { OrderItemPayload } from '../../../models/order.models';
import { OrderQueryRepository } from '../common/order-query.repository';

@Injectable()
export class OrderClientRepository extends OrderQueryRepository {
  constructor(
    @InjectRepository(Order)
    repository: Repository<Order>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {
    super(repository);
  }

  create(payload: Partial<Order>): Order {
    return this.repository.create(payload);
  }

  /**
   * Saves the order with its items in one transaction: assigns the next
   * order number, takes a coupon use when `order.couponId` is set, and rolls
   * everything back if any step fails.
   */
  async createWithItems(
    order: Order,
    items: OrderItemPayload[],
  ): Promise<Order> {
    return this.repository.manager.transaction(async (manager) => {
      // Serialises order creation per shop so numbers never clash.
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        order.shopId,
      ]);

      order.orderNumber = await this.findNextOrderNumber(manager, order.shopId);

      if (order.couponId) {
        await this.claimCoupon(manager, order.couponId);
      }

      const saved = await manager.save(Order, order);
      const entities = items.map((item) =>
        manager.create(OrderProduct, { ...item, orderId: saved.id }),
      );
      await manager.save(OrderProduct, entities);

      return saved;
    });
  }

  /** The shop's products for the ids, with what pricing needs. */
  async findProductsForPricing(
    shopId: string,
    productIds: string[],
  ): Promise<Product[]> {
    const uniqueProductIds = [...new Set(productIds)];

    if (uniqueProductIds.length === 0) {
      return [];
    }

    return this.productRepository.find({
      where: { shopId, id: In(uniqueProductIds) },
      relations: { variations: true },
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        available: true,
        price: true,
        oldPrice: true,
        variations: {
          id: true,
          price: true,
          oldPrice: true,
          available: true,
        },
      },
    });
  }

  async findProductImageUrls(
    productIds: string[],
  ): Promise<Map<string, string>> {
    const uniqueProductIds = Array.from(new Set(productIds));

    if (uniqueProductIds.length === 0) {
      return new Map();
    }

    const products = await this.productRepository.find({
      where: { id: In(uniqueProductIds) },
      relations: { images: true },
      select: { id: true, images: { url: true, sort: true } },
    });

    const imageUrls = new Map<string, string>();
    for (const product of products) {
      const [firstImage] = [...(product.images ?? [])].sort(
        (a, b) => a.sort - b.sort,
      );
      if (firstImage) {
        imageUrls.set(product.id, firstImage.url);
      }
    }

    return imageUrls;
  }

  private async findNextOrderNumber(
    manager: EntityManager,
    shopId: string,
  ): Promise<string> {
    const result = await manager
      .createQueryBuilder(Order, 'order')
      .select(
        `COALESCE(MAX(CASE WHEN "order"."order_number" ~ '^[0-9]+$' THEN "order"."order_number"::bigint END), 0)`,
        'lastOrderNumber',
      )
      .where('order.shopId = :shopId', { shopId })
      .getRawOne<{ lastOrderNumber: string }>();

    return String(Number(result?.lastOrderNumber ?? 0) + 1);
  }
}
