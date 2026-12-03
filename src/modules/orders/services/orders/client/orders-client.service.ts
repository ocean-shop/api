import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NOTIFICATION_EVENTS } from '../../../../notifications/constants/notification.constants';
import { OrderCreatedEvent } from '../../../../notifications/models/notification.models';
import { JwtPayload } from '../../../../user/models/auth-request.models';
import { CreateOrderDto } from '../../../dto/create-order.dto';
import { ListOrdersQueryDto } from '../../../dto/list-orders-query.dto';
import { QuoteOrderDto } from '../../../dto/quote-order.dto';
import {
  OrderPaymentStatus,
  OrderStatus,
} from '../../../entities/enums/order.enum';
import { Order } from '../../../entities/order.entity';
import {
  toAmountString,
  toCheckoutQuoteResponse,
} from '../../../helpers/order-pricing/order-pricing.helpers';
import {
  CheckoutQuote,
  CheckoutQuoteResponse,
  OrderCustomer,
  OrderItemPayload,
  OrdersListResponse,
} from '../../../models/order.models';
import { OrderClientRepository } from '../../../repositories/order/client/order-client.repository';
import { CheckoutService } from '../../checkout/checkout.service';
import { OrderEmailService } from '../../email/order-email.service';
import {
  resolvePagination,
  toListResponse,
} from '../../../../../core/response/helpers/list-response/list-response.helpers';
import { assertCanAccessUser } from '../../../../user/helpers/access/access.helpers';

@Injectable()
export class OrdersClientService {
  private readonly logger = new Logger(OrdersClientService.name);

  constructor(
    private readonly orderClientRepository: OrderClientRepository,
    private readonly checkoutService: CheckoutService,
    private readonly orderEmailService: OrderEmailService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /** What the cart costs now; checks the promo code without using it. */
  async quoteOrder(
    dto: QuoteOrderDto,
    requester?: JwtPayload,
  ): Promise<CheckoutQuoteResponse> {
    const quote = await this.checkoutService.quoteOrder({
      shopId: dto.shopId,
      items: dto.items,
      couponCode: dto.couponCode,
      customer: this.toCustomer(dto, requester),
    });

    return toCheckoutQuoteResponse(quote);
  }

  /**
   * The user comes from the access token (guests have none) and the amounts
   * from the catalog, so a client can't order for someone else or set prices.
   */
  async createOrder(
    dto: CreateOrderDto,
    requester?: JwtPayload,
  ): Promise<Order> {
    const customer = this.toCustomer(dto, requester);
    const quote = await this.checkoutService.quoteOrder({
      shopId: dto.shopId,
      items: dto.items,
      couponCode: dto.couponCode,
      customer,
    });

    const order = this.orderClientRepository.create({
      shopId: dto.shopId,
      userId: customer.userId,
      shippingNumber: dto.shippingNumber,
      firstName: dto.firstName ?? null,
      lastName: dto.lastName ?? null,
      middleName: dto.middleName ?? null,
      email: dto.email ?? null,
      phoneNumber: dto.phoneNumber ?? null,
      subtotalAmount: toAmountString(quote.subtotalKopecks),
      discountAmount: toAmountString(quote.discountKopecks),
      totalAmount: toAmountString(quote.totalKopecks),
      couponId: quote.coupon?.id ?? null,
      couponCode: quote.coupon?.code ?? null,
      paymentMethod: dto.paymentMethod,
      paymentStatus: OrderPaymentStatus.UNPAID,
      shippingMethod: dto.shippingMethod,
      status: OrderStatus.PENDING,
    });

    const savedOrder = await this.orderClientRepository.createWithItems(
      order,
      this.toItemPayloads(quote),
    );

    const createdOrder = await this.orderClientRepository.findById(
      savedOrder.id,
    );

    // Email delivery must not block or fail order creation.
    this.orderEmailService
      .sendOrderCreatedEmail(createdOrder)
      .catch((error: Error) =>
        this.logger.error(
          `Failed to send order created email for order ${createdOrder.id}: ${error.message}`,
        ),
      );

    this.emitOrderCreated(createdOrder);

    return createdOrder;
  }

  private toCustomer(
    dto: QuoteOrderDto,
    requester?: JwtPayload,
  ): OrderCustomer {
    return {
      userId: requester?.sub ?? null,
      phoneNumber: dto.phoneNumber ?? null,
    };
  }

  private toItemPayloads(quote: CheckoutQuote): OrderItemPayload[] {
    return quote.lines.map((line) => ({
      productId: line.productId,
      variationId: line.variationId,
      unitPrice: toAmountString(line.unitPriceKopecks),
      quantity: line.quantity,
    }));
  }

  /** Listeners run asynchronously and never fail the order. */
  private emitOrderCreated(order: Order): void {
    const event: OrderCreatedEvent = {
      shopId: order.shopId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount,
      firstName: order.firstName,
      lastName: order.lastName,
    };

    this.eventEmitter.emit(NOTIFICATION_EVENTS.ORDER_CREATED, event);
  }

  async listOrdersByUser(
    userId: string,
    query: ListOrdersQueryDto,
    requester?: JwtPayload,
  ): Promise<OrdersListResponse> {
    assertCanAccessUser(userId, requester);

    const { page, limit, skip } = resolvePagination(query);
    const { items, total } =
      await this.orderClientRepository.findAllByShopIdAndUserId(
        query.shopId,
        userId,
        skip,
        limit,
      );

    return toListResponse(items, total, page, limit);
  }

  async getOrderById(id: string, requester?: JwtPayload): Promise<Order> {
    const order = await this.orderClientRepository.findById(id);
    assertCanAccessUser(order.userId, requester);

    return order;
  }
}
