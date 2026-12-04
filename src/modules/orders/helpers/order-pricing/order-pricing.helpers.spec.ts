import { BadRequestException } from '@nestjs/common';
import {
  ProductStatus,
  ProductType,
} from '../../../catalog/entities/enums/product.enum';
import { CouponType } from '../../entities/enums/coupon.enum';
import {
  mergeOrderItems,
  priceOrderItems,
  sumOrderLines,
  toAmountString,
  toCheckoutQuoteResponse,
  toHryvnias,
} from './order-pricing.helpers';

const buildProduct = (overrides: Record<string, unknown> = {}): any => ({
  id: 'p1',
  name: 'Футболка',
  type: ProductType.SIMPLE,
  status: ProductStatus.ACTIVE,
  available: true,
  price: '100.00',
  oldPrice: null,
  variations: [],
  ...overrides,
});

describe('order pricing helpers', () => {
  describe('toAmountString / toHryvnias', () => {
    it('should format kopecks for the DB and for the API', () => {
      expect(toAmountString(9050)).toBe('90.50');
      expect(toAmountString(0)).toBe('0.00');
      expect(toHryvnias(9050)).toBe(90.5);
    });
  });

  describe('mergeOrderItems', () => {
    it('should merge the same product and variation into one line', () => {
      const result = mergeOrderItems([
        { productId: 'p1', quantity: 1 },
        { productId: 'p1', variationId: 'v1', quantity: 2 },
        { productId: 'p1', variationId: null, quantity: 3 },
        { productId: 'p1', variationId: 'v1', quantity: 1 },
        { productId: 'p1', variationId: 'v2', quantity: 1 },
      ]);

      expect(result).toEqual([
        { productId: 'p1', variationId: null, quantity: 4 },
        { productId: 'p1', variationId: 'v1', quantity: 3 },
        { productId: 'p1', variationId: 'v2', quantity: 1 },
      ]);
    });
  });

  describe('priceOrderItems', () => {
    it('should price a simple product from the catalog', () => {
      const result = priceOrderItems(
        [{ productId: 'p1', quantity: 2 }],
        [buildProduct({ price: '100.50', oldPrice: '120.00' })],
      );

      expect(result).toEqual([
        {
          productId: 'p1',
          variationId: null,
          quantity: 2,
          unitPriceKopecks: 10050,
          isOnSale: true,
        },
      ]);
    });

    it('should not treat an old price below the price as a sale', () => {
      const [line] = priceOrderItems(
        [{ productId: 'p1', quantity: 1 }],
        [buildProduct({ oldPrice: '90.00' })],
      );

      expect(line.isOnSale).toBe(false);
    });

    it('should price several variations of one product separately', () => {
      const product = buildProduct({
        type: ProductType.VARIABLE,
        price: '0.00',
        variations: [
          { id: 'v1', price: '200.00', oldPrice: null, available: true },
          { id: 'v2', price: '250.00', oldPrice: '300.00', available: true },
        ],
      });

      const result = priceOrderItems(
        [
          { productId: 'p1', variationId: 'v1', quantity: 1 },
          { productId: 'p1', variationId: 'v2', quantity: 2 },
        ],
        [product],
      );

      expect(result).toEqual([
        {
          productId: 'p1',
          variationId: 'v1',
          quantity: 1,
          unitPriceKopecks: 20000,
          isOnSale: false,
        },
        {
          productId: 'p1',
          variationId: 'v2',
          quantity: 2,
          unitPriceKopecks: 25000,
          isOnSale: true,
        },
      ]);
    });

    it('should reject products of another shop or unknown ids', () => {
      expect(() =>
        priceOrderItems(
          [
            { productId: 'p1', quantity: 1 },
            { productId: 'p2', quantity: 1 },
            { productId: 'p2', variationId: 'v1', quantity: 1 },
          ],
          [buildProduct()],
        ),
      ).toThrow('Невідомі ID продуктів для цього магазину: p2');
    });

    it.each([
      ['inactive', { status: ProductStatus.INACTIVE }],
      ['draft', { status: ProductStatus.DRAFT }],
      ['unavailable', { available: false }],
    ])('should reject a %s product', (_label, overrides) => {
      expect(() =>
        priceOrderItems(
          [{ productId: 'p1', quantity: 1 }],
          [buildProduct(overrides)],
        ),
      ).toThrow(BadRequestException);
    });

    it('should require a variation for a variable product', () => {
      expect(() =>
        priceOrderItems(
          [{ productId: 'p1', quantity: 1 }],
          [buildProduct({ type: ProductType.VARIABLE })],
        ),
      ).toThrow('Оберіть варіант товару «Футболка»');
    });

    it('should reject a variation of another product', () => {
      expect(() =>
        priceOrderItems(
          [{ productId: 'p1', variationId: 'other', quantity: 1 }],
          [buildProduct({ variations: undefined })],
        ),
      ).toThrow('Обраний варіант товару «Футболка» не знайдено');
    });

    it('should reject an unavailable variation', () => {
      expect(() =>
        priceOrderItems(
          [{ productId: 'p1', variationId: 'v1', quantity: 1 }],
          [
            buildProduct({
              variations: [
                { id: 'v1', price: '1.00', oldPrice: null, available: false },
              ],
            }),
          ],
        ),
      ).toThrow('Обраний варіант товару «Футболка» зараз недоступний');
    });
  });

  describe('sumOrderLines', () => {
    it('should sum price times quantity', () => {
      expect(
        sumOrderLines([
          { unitPriceKopecks: 1050, quantity: 2 } as any,
          { unitPriceKopecks: 99, quantity: 3 } as any,
        ]),
      ).toBe(2397);
    });
  });

  describe('toCheckoutQuoteResponse', () => {
    it('should convert the quote to hryvnias', () => {
      const result = toCheckoutQuoteResponse({
        lines: [
          {
            productId: 'p1',
            variationId: null,
            quantity: 3,
            unitPriceKopecks: 3333,
            isOnSale: false,
          },
        ],
        subtotalKopecks: 9999,
        discountKopecks: 1000,
        totalKopecks: 8999,
        coupon: {
          code: 'MINUS10',
          type: CouponType.FIXED,
          value: '10.00',
        } as any,
      });

      expect(result).toEqual({
        items: [
          {
            productId: 'p1',
            variationId: null,
            quantity: 3,
            unitPrice: 33.33,
            totalPrice: 99.99,
          },
        ],
        subtotalAmount: 99.99,
        discountAmount: 10,
        totalAmount: 89.99,
        coupon: { code: 'MINUS10', type: CouponType.FIXED, value: 10 },
      });
    });

    it('should return a null coupon when none is applied', () => {
      const result = toCheckoutQuoteResponse({
        lines: [],
        subtotalKopecks: 0,
        discountKopecks: 0,
        totalKopecks: 0,
        coupon: null,
      });

      expect(result.coupon).toBeNull();
    });
  });
});
