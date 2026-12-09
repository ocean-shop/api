import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  PRODUCT_AI_LANDING_ERROR_CODE_MAX_LENGTH,
  PRODUCT_AI_LANDING_MODEL_MAX_LENGTH,
} from '../constants/product-ai-landing.constants';
import type { ProductAiLandingContent } from '../models/product-ai-landing.models';
import { ProductAiLandingStatus } from './enums/product-ai-landing.enum';
import { Product } from './product.entity';

/**
 * AI-generated landing of a product (JSON blocks rendered by the storefront).
 * The product always belongs to `shopId`: the composite FK enforces it.
 */
@Entity('product_ai_landings')
export class ProductAiLanding {
  @PrimaryColumn('uuid', { name: 'product_id' })
  productId: string;

  @Column({ type: 'uuid', name: 'shop_id' })
  shopId: string;

  @Column({
    type: 'enum',
    enum: ProductAiLandingStatus,
    enumName: 'product_ai_landing_status',
    default: ProductAiLandingStatus.PENDING,
  })
  status: ProductAiLandingStatus;

  /** Null until the first generation succeeds; kept when a later one fails. */
  @Column({ type: 'jsonb', nullable: true })
  content: ProductAiLandingContent | null;

  @Column({
    type: 'varchar',
    length: PRODUCT_AI_LANDING_MODEL_MAX_LENGTH,
    nullable: true,
  })
  model: string | null;

  @Column({
    type: 'varchar',
    length: PRODUCT_AI_LANDING_ERROR_CODE_MAX_LENGTH,
    name: 'error_code',
    nullable: true,
  })
  errorCode: string | null;

  /** Identifies the latest request: an older generation never overwrites it. */
  @Column({ type: 'timestamptz', name: 'requested_at' })
  requestedAt: Date;

  @Column({ type: 'timestamptz', name: 'generated_at', nullable: true })
  generatedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => Product, (product) => product.aiLanding, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;
}
