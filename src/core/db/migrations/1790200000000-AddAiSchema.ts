import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAiSchema1790200000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- pgvector: vector / halfvec column types and HNSW indexes.
      CREATE EXTENSION IF NOT EXISTS vector;

      -- One embedding per product for semantic search and the AI assistant.
      -- halfvec(1024) matches voyage-4's default output at half the storage of
      -- vector(1024). content_hash (sha256 hex of the embedded text) and model
      -- let the indexer skip products whose text and model have not changed.
      -- The composite foreign key targets uq_products_id_shop_id, so the
      -- product is guaranteed to belong to the embedding's shop.
      CREATE TABLE IF NOT EXISTS product_embeddings (
        product_id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        embedding HALFVEC(1024) NOT NULL,
        model VARCHAR(100) NOT NULL,
        content_hash CHAR(64) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT fk_product_embeddings_product
          FOREIGN KEY (product_id, shop_id)
          REFERENCES products(id, shop_id) ON DELETE CASCADE
      );

      -- Approximate nearest-neighbour search by cosine distance.
      CREATE INDEX IF NOT EXISTS idx_product_embeddings_embedding_hnsw
        ON product_embeddings USING hnsw (embedding halfvec_cosine_ops);

      -- Searches are always scoped to one shop.
      CREATE INDEX IF NOT EXISTS idx_product_embeddings_shop_id
        ON product_embeddings(shop_id);

      -- AI moderation result, kept apart from status: the AI only suggests,
      -- the service (or an admin) decides the final status.
      CREATE TYPE product_review_ai_verdict AS ENUM (
        'approve',
        'reject',
        'needs_review'
      );

      ALTER TABLE product_reviews
        ADD COLUMN IF NOT EXISTS ai_verdict product_review_ai_verdict,
        ADD COLUMN IF NOT EXISTS ai_reason VARCHAR(500),
        ADD COLUMN IF NOT EXISTS ai_categories VARCHAR(50)[] NOT NULL DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS ai_moderated_at TIMESTAMPTZ;

      -- Token usage per AI call, for cost tracking and per-shop budgets.
      -- shop_id is SET NULL on shop deletion so platform cost totals survive.
      CREATE TABLE IF NOT EXISTS ai_usage_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        shop_id UUID REFERENCES shops(id) ON DELETE SET NULL,
        feature VARCHAR(50) NOT NULL,
        model VARCHAR(100) NOT NULL,
        input_tokens INT NOT NULL DEFAULT 0,
        output_tokens INT NOT NULL DEFAULT 0,
        cache_read_tokens INT NOT NULL DEFAULT 0,
        cache_creation_tokens INT NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT chk_ai_usage_logs_tokens CHECK (
          input_tokens >= 0
          AND output_tokens >= 0
          AND cache_read_tokens >= 0
          AND cache_creation_tokens >= 0
        )
      );

      -- Serves "usage of a shop over a period" for budgets and statistics.
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_shop_created
        ON ai_usage_logs(shop_id, created_at DESC);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_ai_usage_logs_shop_created;
      DROP TABLE IF EXISTS ai_usage_logs;

      ALTER TABLE product_reviews
        DROP COLUMN IF EXISTS ai_moderated_at,
        DROP COLUMN IF EXISTS ai_categories,
        DROP COLUMN IF EXISTS ai_reason,
        DROP COLUMN IF EXISTS ai_verdict;
      DROP TYPE IF EXISTS product_review_ai_verdict;

      DROP INDEX IF EXISTS idx_product_embeddings_shop_id;
      DROP INDEX IF EXISTS idx_product_embeddings_embedding_hnsw;
      DROP TABLE IF EXISTS product_embeddings;

      DROP EXTENSION IF EXISTS vector;
    `);
  }
}
