import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddShopSettingsUseCoupons1790100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE shop_settings
        ADD COLUMN IF NOT EXISTS use_coupons BOOLEAN NOT NULL DEFAULT false;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE shop_settings
        DROP COLUMN IF EXISTS use_coupons;
    `);
  }
}
