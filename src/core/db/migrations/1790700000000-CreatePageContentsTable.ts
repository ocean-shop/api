import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePageContentsTable1790700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Editable storefront copy, one row per shop and page. Pages without a
      -- row show built-in defaults, so no backfill is needed.
      CREATE TABLE IF NOT EXISTS page_contents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        shop_id UUID NOT NULL,
        page_key VARCHAR(64) NOT NULL,
        draft JSONB NOT NULL,
        published JSONB NULL,
        published_at TIMESTAMPTZ NULL,
        updated_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT fk_page_contents_shop
          FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        CONSTRAINT fk_page_contents_updated_by
          FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT uq_page_contents_shop_page_key UNIQUE (shop_id, page_key)
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS page_contents;`);
  }
}
