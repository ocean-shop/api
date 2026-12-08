import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  PRODUCT_EMBEDDING_CONTENT_HASH_LENGTH,
  PRODUCT_EMBEDDING_DIMENSIONS,
  PRODUCT_EMBEDDING_MODEL_MAX_LENGTH,
} from '../constants/product-embedding.constants';
import { Product } from './product.entity';
import { Shop } from './shop.entity';

/**
 * Semantic embedding of a product, one per product. The product always belongs
 * to `shopId`: the composite foreign key in the migration enforces it.
 * `contentHash` + `model` let the indexer skip unchanged products.
 */
@Entity('product_embeddings')
export class ProductEmbedding {
  @PrimaryColumn({ type: 'uuid', name: 'product_id' })
  productId: string;

  @Column({ type: 'uuid', name: 'shop_id' })
  shopId: string;

  @Column({ type: 'halfvec', length: PRODUCT_EMBEDDING_DIMENSIONS })
  embedding: number[];

  @Column({ type: 'varchar', length: PRODUCT_EMBEDDING_MODEL_MAX_LENGTH })
  model: string;

  @Column({
    type: 'char',
    length: PRODUCT_EMBEDDING_CONTENT_HASH_LENGTH,
    name: 'content_hash',
  })
  contentHash: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Shop, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shop_id' })
  shop: Shop;

  @OneToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;
}
