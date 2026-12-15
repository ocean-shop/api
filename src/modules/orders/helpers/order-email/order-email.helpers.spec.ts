import { PAYMENT_LABELS } from '../../constants/order-email.constants';
import {
  OrderPaymentMethod,
  OrderPaymentStatus,
} from '../../entities/enums/order.enum';
import {
  formatMoney,
  formatOrderDate,
  getPaymentLabel,
  pickOrderEmailIntro,
  toKopecks,
  toOrderEmailValues,
} from './order-email.helpers';

describe('order-email.helpers', () => {
  describe('toKopecks', () => {
    it.each([
      ['1299.99', 129999],
      [10, 1000],
      ['0.1', 10],
    ])('should convert %p to %p kopecks', (amount, expected) => {
      expect(toKopecks(amount)).toBe(expected);
    });
  });

  describe('formatMoney', () => {
    it('should format kopecks as hryvnias with the currency sign', () => {
      expect(formatMoney(129950).replace(/\s/g, ' ')).toBe('1 299,5 ₴');
    });
  });

  describe('formatOrderDate', () => {
    it('should format the date in Kyiv time without the year suffix', () => {
      // 22:30 UTC on Oct 7 is already Oct 8 in Kyiv.
      expect(formatOrderDate(new Date('2026-10-07T22:30:00Z'))).toBe(
        '8 жовтня 2026',
      );
    });
  });

  describe('getPaymentLabel', () => {
    it('should label cash on delivery', () => {
      expect(
        getPaymentLabel({
          paymentMethod: OrderPaymentMethod.COD,
          paymentStatus: OrderPaymentStatus.UNPAID,
        }),
      ).toBe(PAYMENT_LABELS.CASH_ON_DELIVERY);
    });

    it('should label manual payment', () => {
      expect(
        getPaymentLabel({
          paymentMethod: OrderPaymentMethod.MANUAL,
          paymentStatus: OrderPaymentStatus.UNPAID,
        }),
      ).toBe(PAYMENT_LABELS.MANUAL);
    });

    it.each([
      [OrderPaymentStatus.PAID, PAYMENT_LABELS.CARD_PAID],
      [OrderPaymentStatus.UNPAID, PAYMENT_LABELS.CARD_UNPAID],
    ])('should label a card payment that is %s', (paymentStatus, label) => {
      const cardMethod = Object.values(OrderPaymentMethod).find(
        (method) => method !== OrderPaymentMethod.COD,
      ) as OrderPaymentMethod;

      expect(
        getPaymentLabel({ paymentMethod: cardMethod, paymentStatus }),
      ).toBe(label);
    });
  });

  describe('toOrderEmailValues', () => {
    it('should pick the placeholder values from the email context', () => {
      const result = toOrderEmailValues({
        orderNumber: '48211',
        orderDate: '8 жовтня 2026',
        firstName: 'Олена',
        total: '100 ₴',
        itemsCount: 2,
        items: [],
        email: 'a@b.c',
      } as any);

      expect(result).toEqual({
        orderNumber: '48211',
        orderDate: '8 жовтня 2026',
        firstName: 'Олена',
        total: '100 ₴',
        itemsCount: 2,
      });
    });
  });

  describe('pickOrderEmailIntro', () => {
    const content = {
      subject: 'Тема',
      texts: { title: 'Т', intro: 'Ми', introWithName: 'Олена, ми' },
    };

    it('should use the personal intro when the name is known', () => {
      expect(pickOrderEmailIntro(content, 'Олена')).toEqual({
        subject: 'Тема',
        texts: { title: 'Т', intro: 'Олена, ми' },
      });
    });

    it('should use the neutral intro without a name', () => {
      expect(pickOrderEmailIntro(content, null).texts.intro).toBe('Ми');
    });

    it('should use the neutral intro when the personal one is empty', () => {
      const result = pickOrderEmailIntro(
        { subject: 'Тема', texts: { intro: 'Ми', introWithName: '' } },
        'Олена',
      );

      expect(result.texts).toEqual({ intro: 'Ми' });
    });

    it('should tolerate content without intros', () => {
      expect(
        pickOrderEmailIntro({ subject: 'Тема', texts: {} }, null).texts,
      ).toEqual({ intro: '' });
    });
  });
});
