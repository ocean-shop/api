import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Shop } from '../../catalog/entities/shop.entity';
import {
  AI_USAGE_FEATURE_MAX_LENGTH,
  AI_USAGE_MODEL_MAX_LENGTH,
} from '../constants/ai-usage.constants';
import type { AiFeature } from '../constants/ai-usage.constants';

/**
 * Token usage of one AI call, for cost tracking and per-shop budgets.
 * Append-only: rows are never updated. `shopId` becomes null when the shop is
 * deleted so platform cost totals survive.
 */
@Entity('ai_usage_logs')
export class AiUsageLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'shop_id', nullable: true })
  shopId: string | null;

  @Column({ type: 'varchar', length: AI_USAGE_FEATURE_MAX_LENGTH })
  feature: AiFeature;

  @Column({ type: 'varchar', length: AI_USAGE_MODEL_MAX_LENGTH })
  model: string;

  @Column({ type: 'int', name: 'input_tokens', default: 0 })
  inputTokens: number;

  @Column({ type: 'int', name: 'output_tokens', default: 0 })
  outputTokens: number;

  @Column({ type: 'int', name: 'cache_read_tokens', default: 0 })
  cacheReadTokens: number;

  @Column({ type: 'int', name: 'cache_creation_tokens', default: 0 })
  cacheCreationTokens: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Shop, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'shop_id' })
  shop: Shop | null;
}
