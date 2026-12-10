import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductAiLandingsTable1790400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Opt-in per product: the storefront shows an AI-generated landing.
      ALTER TABLE products
        ADD COLUMN IF NOT EXISTS use_ai_landing BOOLEAN NOT NULL DEFAULT false;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_type WHERE typname = 'product_ai_landing_status'
        ) THEN
          CREATE TYPE product_ai_landing_status AS ENUM ('pending', 'ready', 'failed');
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      -- One landing per product, kept apart from products so catalog lists
      -- never load the JSON. The composite FK guarantees the shop matches.
      CREATE TABLE IF NOT EXISTS product_ai_landings (
        product_id UUID PRIMARY KEY,
        shop_id UUID NOT NULL,
        status product_ai_landing_status NOT NULL DEFAULT 'pending',
        content JSONB NULL,
        model VARCHAR(100) NULL,
        error_code VARCHAR(50) NULL,
        requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        generated_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT fk_product_ai_landings_product
          FOREIGN KEY (product_id, shop_id)
          REFERENCES products(id, shop_id)
          ON DELETE CASCADE
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_product_ai_landings_shop_id
        ON product_ai_landings(shop_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_product_ai_landings_shop_id;`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS product_ai_landings;`);
    await queryRunner.query(`DROP TYPE IF EXISTS product_ai_landing_status;`);
    await queryRunner.query(`
      ALTER TABLE products
        DROP COLUMN IF EXISTS use_ai_landing;
    `);
  }
}
