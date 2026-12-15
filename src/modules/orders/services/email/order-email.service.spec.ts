import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from '../../../../core/mail/mail.service';
import { EmailContentsService } from '../../../content/services/email-contents/email-contents.service';
import {
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderShippingMethod,
} from '../../entities/enums/order.enum';
import { OrderClientRepository } from '../../repositories/order/client/order-client.repository';
import { OrderEmailService } from './order-email.service';

describe('OrderEmailService', () => {
  let service: OrderEmailService;
  let mailService: any;
  let orderClientRepository: any;
  let configService: { get: jest.Mock };
  let emailContentsService: { getEmailContent: jest.Mock };

  const SHOP_ID = 'shop-uuid';

  /** Echoes the page key into the subject, so tests can tell the emails apart. */
  const buildEmailContent = (pageKey: string) => ({
    subject: `subject:${pageKey}`,
    texts: {
      title: 'Дякуємо',
      intro: 'Ми вже збираємо',
      introWithName: 'Олена, ми вже збираємо',
      footer: '',
    },
  });

  const manualPaymentConfig: Record<string, string | undefined> = {
    MANUAL_PAYMENT_RECIPIENT: 'ФОП Коваль О.П.',
    MANUAL_PAYMENT_IBAN: 'UA213223130000026007233566001',
    MANUAL_PAYMENT_CARD_NUMBER: '4441 1111 2222 3333',
    MANUAL_PAYMENT_PHONE: '+380671112233',
  };

  const buildOrder = (overrides: Record<string, unknown> = {}): any => ({
    id: 'a1b2c3d4-0000-0000-0000-000000000000',
    shopId: SHOP_ID,
    orderNumber: '48211',
    createdAt: new Date('2026-10-08T10:00:00Z'),
    firstName: 'Олена',
    lastName: 'Коваль',
    middleName: 'Петрівна',
    email: 'olena@example.com',
    phoneNumber: '+380671234567',
    subtotalAmount: '8987.00',
    discountAmount: '500.00',
    totalAmount: '8567.00',
    paymentMethod: OrderPaymentMethod.CARD,
    paymentStatus: OrderPaymentStatus.PAID,
    shippingMethod: OrderShippingMethod.NOVA,
    shippingNumber: 'Відділення №34',
    items: [
      {
        productId: 'p1',
        unitPrice: '1999.00',
        quantity: 1,
        product: { name: 'Sony WH-1000XM5', oldPrice: '2499.00' },
      },
      {
        productId: 'p2',
        unitPrice: '1299.00',
        quantity: 2,
        product: { name: 'Deep Sound', oldPrice: null },
      },
    ],
    ...overrides,
  });

  beforeEach(async () => {
    mailService = { sendMail: jest.fn().mockResolvedValue(undefined) };
    orderClientRepository = {
      findProductImageUrls: jest
        .fn()
        .mockResolvedValue(new Map([['p1', 'https://img/p1.jpg']])),
    };
    configService = {
      get: jest.fn((key: string) => manualPaymentConfig[key]),
    };
    emailContentsService = {
      getEmailContent: jest.fn((_shopId: string, pageKey: string) =>
        Promise.resolve(buildEmailContent(pageKey)),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderEmailService,
        { provide: MailService, useValue: mailService },
        { provide: OrderClientRepository, useValue: orderClientRepository },
        { provide: ConfigService, useValue: configService },
        { provide: EmailContentsService, useValue: emailContentsService },
      ],
    }).compile();

    service = module.get<OrderEmailService>(OrderEmailService);
  });

  it('should skip sending when the order has no email', async () => {
    await service.sendOrderCreatedEmail(buildOrder({ email: null }));

    expect(mailService.sendMail).not.toHaveBeenCalled();
  });

  it('should send the order created email with formatted context', async () => {
    await service.sendOrderCreatedEmail(buildOrder());

    expect(orderClientRepository.findProductImageUrls).toHaveBeenCalledWith([
      'p1',
      'p2',
    ]);
    const [{ to, subject, template, context }] =
      mailService.sendMail.mock.calls[0];
    expect(to).toBe('olena@example.com');
    expect(subject).toBe('subject:email-order-created');
    expect(template).toBe('order-created');
    expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
      SHOP_ID,
      'email-order-created',
      expect.objectContaining({
        orderNumber: '48211',
        orderDate: '8 жовтня 2026',
        firstName: 'Олена',
        itemsCount: 3,
      }),
    );
    expect(context.subject).toBe('subject:email-order-created');
    expect(context.texts).toEqual({
      title: 'Дякуємо',
      intro: 'Олена, ми вже збираємо',
      footer: '',
    });
    expect(context).toMatchObject({
      orderNumber: '48211',
      orderDate: '8 жовтня 2026',
      firstName: 'Олена',
      itemsCount: 3,
      deliveryCost: '80 ₴',
      paymentLabel: 'Оплачено банківською карткою',
      shippingMethod: 'Нова Пошта',
      shippingNumber: 'Відділення №34',
      recipientName: 'Коваль Олена Петрівна',
      phoneNumber: '+380671234567',
      email: 'olena@example.com',
    });
    expect(normalizeSpaces(context.subtotal)).toBe('8 987 ₴');
    expect(normalizeSpaces(context.discount)).toBe('500 ₴');
    expect(normalizeSpaces(context.total)).toBe('8 567 ₴');
    expect(context.items).toHaveLength(2);
    expect(context.items[0]).toMatchObject({
      name: 'Sony WH-1000XM5',
      imageUrl: 'https://img/p1.jpg',
      quantity: 1,
    });
    expect(normalizeSpaces(context.items[0].total)).toBe('1 999 ₴');
    expect(normalizeSpaces(context.items[0].oldTotal)).toBe('2 499 ₴');
    expect(context.items[1]).toMatchObject({
      name: 'Deep Sound',
      imageUrl: null,
      quantity: 2,
      oldTotal: null,
    });
    expect(normalizeSpaces(context.items[1].total)).toBe('2 598 ₴');
  });

  it('should handle optional fields and other payment labels', async () => {
    await service.sendOrderCreatedEmail(
      buildOrder({
        orderNumber: null,
        firstName: null,
        lastName: null,
        middleName: null,
        phoneNumber: null,
        subtotalAmount: '100',
        discountAmount: '0',
        totalAmount: '100',
        paymentMethod: OrderPaymentMethod.COD,
        shippingMethod: OrderShippingMethod.UKR,
        items: [
          { productId: 'p3', unitPrice: '100', quantity: 1, product: null },
        ],
      }),
    );

    const { context } = mailService.sendMail.mock.calls[0][0];
    expect(context).toMatchObject({
      orderNumber: 'a1b2c3d4',
      firstName: null,
      discount: null,
      deliveryCost: null,
      paymentLabel: 'Оплата при отриманні',
      shippingMethod: 'Укрпошта',
      recipientName: null,
      phoneNumber: null,
    });
    expect(context.items[0]).toMatchObject({ name: '', oldTotal: null });
    expect(context.texts.intro).toBe('Ми вже збираємо');
  });

  it('should use the neutral intro when the shop cleared the personal one', async () => {
    emailContentsService.getEmailContent.mockResolvedValue({
      subject: 'Тема',
      texts: { intro: 'Ми вже збираємо' },
    });

    await service.sendOrderCreatedEmail(buildOrder());

    const { context } = mailService.sendMail.mock.calls[0][0];
    expect(context.texts).toEqual({ intro: 'Ми вже збираємо' });
  });

  it('should label unpaid card orders and tolerate missing items', async () => {
    await service.sendOrderCreatedEmail(
      buildOrder({
        paymentStatus: OrderPaymentStatus.UNPAID,
        items: undefined,
      }),
    );

    const { context } = mailService.sendMail.mock.calls[0][0];
    expect(context.paymentLabel).toBe('Оплата банківською карткою');
    expect(context.items).toEqual([]);
    expect(context.itemsCount).toBe(0);
  });

  it('should send payment instructions for manual payment orders', async () => {
    await service.sendOrderCreatedEmail(
      buildOrder({
        paymentMethod: OrderPaymentMethod.MANUAL,
        paymentStatus: OrderPaymentStatus.UNPAID,
      }),
    );

    expect(mailService.sendMail).toHaveBeenCalledTimes(1);
    const [{ to, subject, template, context }] =
      mailService.sendMail.mock.calls[0];
    expect(to).toBe('olena@example.com');
    expect(subject).toBe('subject:email-order-manual-payment');
    expect(template).toBe('order-manual-payment');
    expect(emailContentsService.getEmailContent).toHaveBeenCalledTimes(1);
    expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
      SHOP_ID,
      'email-order-manual-payment',
      expect.objectContaining({
        orderNumber: '48211',
        paymentPhone: '+380671112233',
      }),
    );
    expect(context.texts.intro).toBe('Олена, ми вже збираємо');
    expect(context).toMatchObject({
      orderNumber: '48211',
      firstName: 'Олена',
      paymentLabel: 'Оплата за реквізитами',
      payment: {
        recipient: 'ФОП Коваль О.П.',
        iban: 'UA213223130000026007233566001',
        cardNumber: '4441 1111 2222 3333',
        phone: '+380671112233',
      },
    });
    expect(normalizeSpaces(context.total)).toBe('8 567 ₴');
    expect(configService.get).toHaveBeenCalledWith('MANUAL_PAYMENT_IBAN');
  });

  it('should send manual payment email with empty details when not configured', async () => {
    configService.get.mockReturnValue(undefined);

    await service.sendOrderCreatedEmail(
      buildOrder({ paymentMethod: OrderPaymentMethod.MANUAL }),
    );

    const { template, context } = mailService.sendMail.mock.calls[0][0];
    expect(template).toBe('order-manual-payment');
    expect(context.payment).toEqual({
      recipient: null,
      iban: null,
      cardNumber: null,
      phone: null,
    });
    expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
      SHOP_ID,
      'email-order-manual-payment',
      expect.objectContaining({ paymentPhone: null }),
    );
  });

  it('should skip manual payment email when the order has no email', async () => {
    await service.sendOrderCreatedEmail(
      buildOrder({ paymentMethod: OrderPaymentMethod.MANUAL, email: null }),
    );

    expect(mailService.sendMail).not.toHaveBeenCalled();
    expect(emailContentsService.getEmailContent).not.toHaveBeenCalled();
  });
});

function normalizeSpaces(value: string): string {
  return value.replace(/\s/g, ' ');
}
