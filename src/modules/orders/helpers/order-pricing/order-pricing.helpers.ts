import { BadRequestException } from '@nestjs/common';
import {
  ProductStatus,
  ProductType,
} from '../../../catalog/entities/enums/product.enum';
import { Product } from '../../../catalog/entities/product.entity';
import { KOPECKS_PER_HRYVNIA } from '../../constants/order-email.constants';
import { ORDER_MESSAGES } from '../../constants/order-messages.constants';
import {
  CheckoutQuote,
  CheckoutQuoteResponse,
  OrderItemInput,
  PricedOrderLine,
} from '../../models/order.models';
import { toKopecks } from '../order-email/order-email.helpers';

/** Kopecks as a NUMERIC(10,2) string for the DB. */
export const toAmountString = (kopecks: number): string =>
  (kopecks / KOPECKS_PER_HRYVNIA).toFixed(2);

export const toHryvnias = (kopecks: number): number =>
  kopecks / KOPECKS_PER_HRYVNIA;

const toLineKey = (productId: string, variationId: string | null): string =>
  `${productId}:${variationId ?? ''}`;

/** Same product and variation twice in a cart becomes one line. */
export const mergeOrderItems = (items: OrderItemInput[]): OrderItemInput[] => {
  const merged = new Map<string, OrderItemInput>();

  for (const item of items) {
    const variationId = item.variationId ?? null;
    const key = toLineKey(item.productId, variationId);
    const quantity = (merged.get(key)?.quantity ?? 0) + item.quantity;

    merged.set(key, { productId: item.productId, variationId, quantity });
  }

  return [...merged.values()];
};

const isOnSale = (price: string, oldPrice: string | null): boolean =>
  oldPrice !== null && toKopecks(oldPrice) > toKopecks(price);

const ensureProductOrderable = (product: Product): void => {
  if (product.status !== ProductStatus.ACTIVE || !product.available) {
    throw new BadRequestException(
      ORDER_MESSAGES.productUnavailable(product.name),
    );
  }
};

const priceVariationLine = (
  item: OrderItemInput,
  product: Product,
  variationId: string,
): PricedOrderLine => {
  const variation = (product.variations ?? []).find(
    (candidate) => candidate.id === variationId,
  );

  if (!variation) {
    throw new BadRequestException(
      ORDER_MESSAGES.variationNotFound(product.name),
    );
  }

  if (!variation.available) {
    throw new BadRequestException(
      ORDER_MESSAGES.variationUnavailable(product.name),
    );
  }

  return {
    productId: product.id,
    variationId: variation.id,
    quantity: item.quantity,
    unitPriceKopecks: toKopecks(variation.price),
    isOnSale: isOnSale(variation.price, variation.oldPrice),
  };
};

/**
 * A variable product has no price of its own, so the customer must pick a
 * variation; a sent variation always wins, whatever the product type.
 */
const priceOrderLine = (
  item: OrderItemInput,
  product: Product,
): PricedOrderLine => {
  ensureProductOrderable(product);

  if (item.variationId) {
    return priceVariationLine(item, product, item.variationId);
  }

  if (product.type === ProductType.VARIABLE) {
    throw new BadRequestException(
      ORDER_MESSAGES.variationRequired(product.name),
    );
  }

  return {
    productId: product.id,
    variationId: null,
    quantity: item.quantity,
    unitPriceKopecks: toKopecks(product.price),
    isOnSale: isOnSale(product.price, product.oldPrice),
  };
};

/**
 * Prices the cart from the catalog. `products` must be the shop's products
 * (with variations) for the item ids; any id missing from it is rejected.
 */
export const priceOrderItems = (
  items: OrderItemInput[],
  products: Product[],
): PricedOrderLine[] => {
  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );
  const missingProductIds = [
    ...new Set(
      items
        .map((item) => item.productId)
        .filter((productId) => !productsById.has(productId)),
    ),
  ];

  if (missingProductIds.length > 0) {
    throw new BadRequestException(
      ORDER_MESSAGES.unknownProducts(missingProductIds),
    );
  }

  return items.map((item) =>
    priceOrderLine(item, productsById.get(item.productId) as Product),
  );
};

export const sumOrderLines = (lines: PricedOrderLine[]): number =>
  lines.reduce((sum, line) => sum + line.unitPriceKopecks * line.quantity, 0);

export const toCheckoutQuoteResponse = (
  quote: CheckoutQuote,
): CheckoutQuoteResponse => ({
  items: quote.lines.map((line) => ({
    productId: line.productId,
    variationId: line.variationId,
    quantity: line.quantity,
    unitPrice: toHryvnias(line.unitPriceKopecks),
    totalPrice: toHryvnias(line.unitPriceKopecks * line.quantity),
  })),
  subtotalAmount: toHryvnias(quote.subtotalKopecks),
  discountAmount: toHryvnias(quote.discountKopecks),
  totalAmount: toHryvnias(quote.totalKopecks),
  coupon: quote.coupon
    ? {
        code: quote.coupon.code,
        type: quote.coupon.type,
        value: Number(quote.coupon.value),
      }
    : null,
});
