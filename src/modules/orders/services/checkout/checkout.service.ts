import { BadRequestException, Injectable } from '@nestjs/common';
import { COUPON_MESSAGES } from '../../constants/coupon-messages.constants';
import { Coupon } from '../../entities/coupon.entity';
import {
  calculateCouponDiscount,
  getCouponRejection,
  normalizeCouponCode,
} from '../../helpers/coupon/coupon.helpers';
import {
  mergeOrderItems,
  priceOrderItems,
  sumOrderLines,
} from '../../helpers/order-pricing/order-pricing.helpers';
import {
  CheckoutInput,
  CheckoutQuote,
  OrderCustomer,
  PricedOrderLine,
} from '../../models/order.models';
import { CouponClientRepository } from '../../repositories/coupon/client/coupon-client.repository';
import { OrderClientRepository } from '../../repositories/order/client/order-client.repository';

/**
 * Prices a cart from the catalog and applies a coupon. The storefront's own
 * numbers are never trusted: this is the only source of order amounts.
 */
@Injectable()
export class CheckoutService {
  constructor(
    private readonly orderClientRepository: OrderClientRepository,
    private readonly couponClientRepository: CouponClientRepository,
  ) {}

  async quoteOrder(input: CheckoutInput): Promise<CheckoutQuote> {
    const items = mergeOrderItems(input.items);
    const products = await this.orderClientRepository.findProductsForPricing(
      input.shopId,
      items.map((item) => item.productId),
    );
    const lines = priceOrderItems(items, products);
    const subtotalKopecks = sumOrderLines(lines);

    if (!input.couponCode) {
      return {
        lines,
        subtotalKopecks,
        discountKopecks: 0,
        totalKopecks: subtotalKopecks,
        coupon: null,
      };
    }

    const coupon = await this.findApplicableCoupon(
      input.shopId,
      input.couponCode,
      subtotalKopecks,
      input.customer,
    );
    const discountKopecks = this.calculateDiscount(coupon, lines);

    return {
      lines,
      subtotalKopecks,
      discountKopecks,
      totalKopecks: subtotalKopecks - discountKopecks,
      coupon,
    };
  }

  private async findApplicableCoupon(
    shopId: string,
    code: string,
    subtotalKopecks: number,
    customer: OrderCustomer,
  ): Promise<Coupon> {
    const coupon = await this.couponClientRepository.findByShopIdAndCode(
      shopId,
      normalizeCouponCode(code),
    );

    if (!coupon) {
      throw new BadRequestException(COUPON_MESSAGES.NOT_FOUND);
    }

    const rejection = getCouponRejection(coupon, subtotalKopecks, new Date());

    if (rejection) {
      throw new BadRequestException(rejection);
    }

    await this.ensureCustomerLimitNotReached(coupon, customer);

    return coupon;
  }

  /** Guests are recognised by phone, so a per-customer coupon needs one. */
  private async ensureCustomerLimitNotReached(
    coupon: Coupon,
    customer: OrderCustomer,
  ): Promise<void> {
    if (coupon.usageLimitPerCustomer === null) {
      return;
    }

    if (!customer.userId && !customer.phoneNumber) {
      throw new BadRequestException(COUPON_MESSAGES.CUSTOMER_REQUIRED);
    }

    const usages = await this.couponClientRepository.countCustomerUsages(
      coupon.id,
      customer,
    );

    if (usages >= coupon.usageLimitPerCustomer) {
      throw new BadRequestException(COUPON_MESSAGES.ALREADY_USED);
    }
  }

  private calculateDiscount(coupon: Coupon, lines: PricedOrderLine[]): number {
    const discount = calculateCouponDiscount(coupon, lines);

    if (discount === 0) {
      throw new BadRequestException(COUPON_MESSAGES.NO_ELIGIBLE_ITEMS);
    }

    return discount;
  }
}
