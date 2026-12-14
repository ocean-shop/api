import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddShopSettingsLogoUrl1790800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE shop_settings
      ADD COLUMN IF NOT EXISTS logo_url VARCHAR(1000);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE shop_settings
      DROP COLUMN IF EXISTS logo_url;
    `);
  }
}
