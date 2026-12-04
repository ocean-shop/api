import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ProductVariation } from '../../catalog/entities/product-variation.entity';
import { Product } from '../../catalog/entities/product.entity';
import { Order } from './order.entity';

@Entity('orders_products')
export class OrderProduct {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'order_id' })
  orderId: string;

  @Column({ type: 'uuid', name: 'product_id' })
  productId: string;

  /** Set for variable products; one order may hold several variations. */
  @Column({ type: 'uuid', name: 'variation_id', nullable: true })
  variationId: string | null;

  /** Catalog price at the time of the order, before any coupon. */
  @Column({ type: 'numeric', precision: 10, scale: 2, name: 'unit_price' })
  unitPrice: string;

  @Column({ type: 'int' })
  quantity: number;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @ManyToOne(() => ProductVariation, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'variation_id' })
  variation: ProductVariation | null;
}
