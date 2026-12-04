import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCouponsTable1790000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE coupon_type AS ENUM ('percentage', 'fixed');

      -- Promo codes of a shop. Codes are stored upper-cased, so the unique
      -- key also makes them case-insensitive.
      CREATE TABLE IF NOT EXISTS coupons (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        shop_id UUID NOT NULL,
        code VARCHAR(50) NOT NULL,
        type coupon_type NOT NULL,
        value NUMERIC(10,2) NOT NULL,
        min_order_amount NUMERIC(10,2),
        max_discount_amount NUMERIC(10,2),
        starts_at TIMESTAMPTZ,
        ends_at TIMESTAMPTZ,
        usage_limit INT,
        usage_limit_per_customer INT,
        used_count INT NOT NULL DEFAULT 0,
        exclude_sale_items BOOLEAN NOT NULL DEFAULT true,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT fk_coupons_shop
          FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        CONSTRAINT uq_coupons_shop_code UNIQUE (shop_id, code),
        CONSTRAINT chk_coupons_value
          CHECK (value > 0 AND (type <> 'percentage' OR value <= 100)),
        CONSTRAINT chk_coupons_min_order_amount
          CHECK (min_order_amount IS NULL OR min_order_amount >= 0),
        CONSTRAINT chk_coupons_max_discount_amount
          CHECK (max_discount_amount IS NULL OR max_discount_amount > 0),
        CONSTRAINT chk_coupons_period
          CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at),
        CONSTRAINT chk_coupons_usage_limit
          CHECK (usage_limit IS NULL OR usage_limit > 0),
        CONSTRAINT chk_coupons_usage_limit_per_customer
          CHECK (usage_limit_per_customer IS NULL OR usage_limit_per_customer > 0),
        CONSTRAINT chk_coupons_used_count CHECK (used_count >= 0)
      );

      -- SET NULL keeps the order's discount when a coupon is deleted;
      -- coupon_code is the snapshot the order keeps for display.
      ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS coupon_id UUID NULL,
        ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(50) NULL;

      ALTER TABLE orders
        ADD CONSTRAINT fk_orders_coupon
          FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE SET NULL;

      -- Serves the per-customer usage count and the "is it used" check.
      CREATE INDEX IF NOT EXISTS idx_orders_coupon_id ON orders(coupon_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_orders_coupon_id;

      ALTER TABLE orders DROP CONSTRAINT IF EXISTS fk_orders_coupon;

      ALTER TABLE orders
        DROP COLUMN IF EXISTS coupon_code,
        DROP COLUMN IF EXISTS coupon_id;

      DROP TABLE IF EXISTS coupons;
      DROP TYPE IF EXISTS coupon_type;
    `);
  }
}
