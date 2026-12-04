import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrderItemVariations1789900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- An order may now hold several variations of one product, so the
      -- (order_id, product_id) key gives way to a surrogate id.
      ALTER TABLE orders_products
        DROP CONSTRAINT IF EXISTS orders_products_pkey;

      ALTER TABLE orders_products
        ADD COLUMN IF NOT EXISTS id UUID NOT NULL DEFAULT gen_random_uuid();

      ALTER TABLE orders_products
        ADD CONSTRAINT pk_orders_products PRIMARY KEY (id);

      -- SET NULL keeps the order line (and its price) when a variation is
      -- deleted from the catalog.
      ALTER TABLE orders_products
        ADD COLUMN IF NOT EXISTS variation_id UUID NULL;

      ALTER TABLE orders_products
        ADD CONSTRAINT fk_orders_products_variation
          FOREIGN KEY (variation_id)
          REFERENCES product_variations(id) ON DELETE SET NULL;

      -- The old primary key served lookups by order; keep them indexed.
      CREATE INDEX IF NOT EXISTS idx_orders_products_order_id
        ON orders_products(order_id);

      CREATE INDEX IF NOT EXISTS idx_orders_products_variation_id
        ON orders_products(variation_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_orders_products_variation_id;
      DROP INDEX IF EXISTS idx_orders_products_order_id;

      ALTER TABLE orders_products
        DROP CONSTRAINT IF EXISTS fk_orders_products_variation;

      ALTER TABLE orders_products
        DROP COLUMN IF EXISTS variation_id;

      -- LOSSY: the old key allows one line per product, so extra lines of
      -- the same product (different variations) are deleted to restore it.
      DELETE FROM orders_products a
        USING orders_products b
        WHERE a.order_id = b.order_id
          AND a.product_id = b.product_id
          AND a.id > b.id;

      ALTER TABLE orders_products
        DROP CONSTRAINT IF EXISTS pk_orders_products;

      ALTER TABLE orders_products
        DROP COLUMN IF EXISTS id;

      ALTER TABLE orders_products
        ADD CONSTRAINT orders_products_pkey PRIMARY KEY (order_id, product_id);
    `);
  }
}
