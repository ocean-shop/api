import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Removes the smart search schema added by AddAiSchema1790200000000: the
 * product_embeddings table and the pgvector extension it needed.
 */
export class DropProductEmbeddings1790600000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_product_embeddings_shop_id;
      DROP INDEX IF EXISTS idx_product_embeddings_embedding_hnsw;
      DROP TABLE IF EXISTS product_embeddings;

      DROP EXTENSION IF EXISTS vector;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE EXTENSION IF NOT EXISTS vector;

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

      CREATE INDEX IF NOT EXISTS idx_product_embeddings_embedding_hnsw
        ON product_embeddings USING hnsw (embedding halfvec_cosine_ops);

      CREATE INDEX IF NOT EXISTS idx_product_embeddings_shop_id
        ON product_embeddings(shop_id);
    `);
  }
}
