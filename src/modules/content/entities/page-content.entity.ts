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
import { User } from '../../user/entities/user.entity';
import { CONTENT_PAGE_KEY_MAX_LENGTH } from '../constants/content-pages.constants';
import type { ContentDocument } from '../models/content.models';

/**
 * Editable copy of one storefront page for one shop. A page without a row
 * shows the built-in defaults (`CONTENT_PAGE_DEFAULTS`).
 */
@Entity('page_contents')
export class PageContent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'shop_id' })
  shopId: string;

  @ManyToOne(() => Shop, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shop_id' })
  shop: Shop;

  /** A `CONTENT_PAGE_KEY` value; unique per shop. */
  @Column({
    type: 'varchar',
    length: CONTENT_PAGE_KEY_MAX_LENGTH,
    name: 'page_key',
  })
  pageKey: string;

  /** The admin's working copy, validated against the page schema on save. */
  @Column({ type: 'jsonb' })
  draft: ContentDocument;

  /** What the storefront shows; null until the first publish. */
  @Column({ type: 'jsonb', nullable: true })
  published: ContentDocument | null;

  @Column({ type: 'timestamptz', name: 'published_at', nullable: true })
  publishedAt: Date | null;

  /** Admin who last saved or published; kept null if the account is gone. */
  @Column({ type: 'uuid', name: 'updated_by', nullable: true })
  updatedBy: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'updated_by' })
  updatedByUser: User | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
