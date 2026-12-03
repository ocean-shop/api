import { ListResponse } from '../../../core/response/models/response.models';
import { Coupon } from '../entities/coupon.entity';
import { Order } from '../entities/order.entity';

export type OrdersListResponse = ListResponse<Order>;

/** What the storefront sends per cart line; prices always come from the DB. */
export type OrderItemInput = {
  productId: string;
  variationId?: string | null;
  quantity: number;
};

/** A cart line priced from the catalog. Money is in kopecks. */
export type PricedOrderLine = {
  productId: string;
  variationId: string | null;
  quantity: number;
  unitPriceKopecks: number;
  /** The item already sells below its `oldPrice`. */
  isOnSale: boolean;
};

/** An order line ready to be stored. */
export type OrderItemPayload = {
  productId: string;
  variationId: string | null;
  unitPrice: string;
  quantity: number;
};

/** Who places the order; drives the per-customer coupon limit. */
export type OrderCustomer = {
  userId: string | null;
  phoneNumber: string | null;
};

export type CheckoutInput = {
  shopId: string;
  items: OrderItemInput[];
  couponCode?: string | null;
  customer: OrderCustomer;
};

/** The server-side price of a cart. Money is in kopecks. */
export type CheckoutQuote = {
  lines: PricedOrderLine[];
  subtotalKopecks: number;
  discountKopecks: number;
  totalKopecks: number;
  coupon: Coupon | null;
};

export type CheckoutQuoteItem = {
  productId: string;
  variationId: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};

export type CheckoutQuoteCoupon = Pick<Coupon, 'code' | 'type'> & {
  value: number;
};

/** The quote as the storefront sees it. Money is in hryvnias. */
export type CheckoutQuoteResponse = {
  items: CheckoutQuoteItem[];
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  coupon: CheckoutQuoteCoupon | null;
};
