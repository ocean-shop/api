import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../../../../core/mail/mail.service';
import { CONTENT_PAGE_KEY } from '../../../content/constants/content-pages.constants';
import { EmailContentsService } from '../../../content/services/email-contents/email-contents.service';
import {
  MANUAL_PAYMENT_CONFIG_KEYS,
  ORDER_CREATED_TEMPLATE,
  ORDER_ID_FALLBACK_LENGTH,
  ORDER_MANUAL_PAYMENT_TEMPLATE,
  SHIPPING_METHOD_LABELS,
} from '../../constants/order-email.constants';
import { OrderPaymentMethod } from '../../entities/enums/order.enum';
import {
  formatMoney,
  formatOrderDate,
  getPaymentLabel,
  pickOrderEmailIntro,
  toKopecks,
  toOrderEmailValues,
} from '../../helpers/order-email/order-email.helpers';
import { Order } from '../../entities/order.entity';
import {
  ManualPaymentDetails,
  OrderCreatedEmailContext,
  OrderEmailItem,
  OrderEmailTemplateContext,
  OrderManualPaymentEmailContext,
} from '../../models/order-email.models';
import type { EmailTextValues } from '../../../content/models/content.models';
import { OrderClientRepository } from '../../repositories/order/client/order-client.repository';

@Injectable()
export class OrderEmailService {
  private readonly logger = new Logger(OrderEmailService.name);

  constructor(
    private readonly mailService: MailService,
    private readonly orderClientRepository: OrderClientRepository,
    private readonly configService: ConfigService,
    private readonly emailContentsService: EmailContentsService,
  ) {}

  async sendOrderCreatedEmail(order: Order): Promise<void> {
    if (!order.email) {
      return;
    }

    const context = await this.buildContext(order, order.email);

    if (order.paymentMethod === OrderPaymentMethod.MANUAL) {
      await this.sendManualPaymentEmail(order, order.email, context);
      return;
    }

    const templateContext = await this.withContent(
      order.shopId,
      CONTENT_PAGE_KEY.EMAIL_ORDER_CREATED,
      context,
    );

    await this.mailService.sendMail({
      to: order.email,
      subject: templateContext.subject,
      template: ORDER_CREATED_TEMPLATE,
      context: templateContext,
    });
    this.logger.log(`Sent order created email for order ${order.id}`);
  }

  private async sendManualPaymentEmail(
    order: Order,
    email: string,
    orderContext: OrderCreatedEmailContext,
  ): Promise<void> {
    const context: OrderManualPaymentEmailContext = {
      ...orderContext,
      payment: this.getManualPaymentDetails(),
    };

    const templateContext = await this.withContent(
      order.shopId,
      CONTENT_PAGE_KEY.EMAIL_ORDER_MANUAL_PAYMENT,
      context,
      { paymentPhone: context.payment.phone },
    );

    await this.mailService.sendMail({
      to: email,
      subject: templateContext.subject,
      template: ORDER_MANUAL_PAYMENT_TEMPLATE,
      context: templateContext,
    });
    this.logger.log(`Sent manual payment email for order ${order.id}`);
  }

  /** Adds the shop's copy of the email, filled with this order's values. */
  private async withContent<TContext extends OrderCreatedEmailContext>(
    shopId: string,
    pageKey:
      | typeof CONTENT_PAGE_KEY.EMAIL_ORDER_CREATED
      | typeof CONTENT_PAGE_KEY.EMAIL_ORDER_MANUAL_PAYMENT,
    context: TContext,
    extraValues: EmailTextValues = {},
  ): Promise<OrderEmailTemplateContext<TContext>> {
    const content = await this.emailContentsService.getEmailContent(
      shopId,
      pageKey,
      { ...toOrderEmailValues(context), ...extraValues },
    );

    return { ...context, ...pickOrderEmailIntro(content, context.firstName) };
  }

  private getManualPaymentDetails(): ManualPaymentDetails {
    const details: ManualPaymentDetails = {
      recipient: this.getConfigValue(MANUAL_PAYMENT_CONFIG_KEYS.RECIPIENT),
      iban: this.getConfigValue(MANUAL_PAYMENT_CONFIG_KEYS.IBAN),
      cardNumber: this.getConfigValue(MANUAL_PAYMENT_CONFIG_KEYS.CARD_NUMBER),
      phone: this.getConfigValue(MANUAL_PAYMENT_CONFIG_KEYS.PHONE),
    };

    if (!details.iban && !details.cardNumber) {
      this.logger.warn(
        'Manual payment details are not configured; the email will ask the customer to wait for a manager',
      );
    }

    return details;
  }

  private getConfigValue(key: string): string | null {
    return this.configService.get<string>(key) || null;
  }

  private async buildContext(
    order: Order,
    email: string,
  ): Promise<OrderCreatedEmailContext> {
    const orderItems = order.items ?? [];
    const imageUrls = await this.orderClientRepository.findProductImageUrls(
      orderItems.map((item) => item.productId),
    );

    const items: OrderEmailItem[] = orderItems.map((item) => {
      const total = toKopecks(item.unitPrice) * item.quantity;
      // A variation line is priced (and discounted) by its variation.
      const oldPrice = item.variationId
        ? item.variation?.oldPrice
        : item.product?.oldPrice;
      const oldTotal = oldPrice ? toKopecks(oldPrice) * item.quantity : 0;
      const name = [item.product?.name, item.variation?.name]
        .filter(Boolean)
        .join(' — ');

      return {
        name,
        imageUrl: imageUrls.get(item.productId) ?? null,
        quantity: item.quantity,
        total: formatMoney(total),
        oldTotal: oldTotal > total ? formatMoney(oldTotal) : null,
      };
    });

    const subtotal = toKopecks(order.subtotalAmount);
    const discount = toKopecks(order.discountAmount);
    const total = toKopecks(order.totalAmount);
    const deliveryCost = total - (subtotal - discount);

    const recipientName = [order.lastName, order.firstName, order.middleName]
      .filter(Boolean)
      .join(' ');

    return {
      orderNumber:
        order.orderNumber ?? order.id.slice(0, ORDER_ID_FALLBACK_LENGTH),
      orderDate: formatOrderDate(order.createdAt),
      firstName: order.firstName,
      items,
      itemsCount: orderItems.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: formatMoney(subtotal),
      discount: discount > 0 ? formatMoney(discount) : null,
      deliveryCost: deliveryCost > 0 ? formatMoney(deliveryCost) : null,
      total: formatMoney(total),
      paymentLabel: getPaymentLabel(order),
      shippingMethod: SHIPPING_METHOD_LABELS[order.shippingMethod],
      shippingNumber: order.shippingNumber,
      recipientName: recipientName || null,
      phoneNumber: order.phoneNumber,
      email,
    };
  }
}
