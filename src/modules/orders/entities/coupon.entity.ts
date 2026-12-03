import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Shop } from '../../catalog/entities/shop.entity';
import { CouponType } from './enums/coupon.enum';

/** A promo code: one per order, applied to the order subtotal. */
@Entity('coupons')
export class Coupon {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'shop_id' })
  shopId: string;

  /** Always upper-cased, so codes are case-insensitive. */
  @Column({ type: 'varchar', length: 50 })
  code: string;

  @Column({ type: 'enum', enum: CouponType, enumName: 'coupon_type' })
  type: CouponType;

  /** Percent (0-100] for `percentage`, hryvnias for `fixed`. */
  @Column({ type: 'numeric', precision: 10, scale: 2 })
  value: string;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    name: 'min_order_amount',
    nullable: true,
  })
  minOrderAmount: string | null;

  /** Cap for a `percentage` discount. */
  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    name: 'max_discount_amount',
    nullable: true,
  })
  maxDiscountAmount: string | null;

  @Column({ type: 'timestamptz', name: 'starts_at', nullable: true })
  startsAt: Date | null;

  @Column({ type: 'timestamptz', name: 'ends_at', nullable: true })
  endsAt: Date | null;

  @Column({ type: 'int', name: 'usage_limit', nullable: true })
  usageLimit: number | null;

  /** Counted per user id or, for guests, per phone number. */
  @Column({ type: 'int', name: 'usage_limit_per_customer', nullable: true })
  usageLimitPerCustomer: number | null;

  /** Orders that hold this coupon and are not cancelled. */
  @Column({ type: 'int', name: 'used_count', default: 0 })
  usedCount: number;

  /** When set, items with an `oldPrice` above the price get no discount. */
  @Column({ type: 'boolean', name: 'exclude_sale_items', default: true })
  excludeSaleItems: boolean;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Shop, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shop_id' })
  shop: Shop;
}
