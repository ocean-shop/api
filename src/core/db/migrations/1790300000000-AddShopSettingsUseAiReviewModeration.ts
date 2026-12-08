import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddShopSettingsUseAiReviewModeration1790300000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Opt-in per shop: AI checks new reviews and publishes clearly
      -- acceptable ones. Off by default, so no shop starts paying for AI calls
      -- or auto-publishing reviews without choosing to.
      ALTER TABLE shop_settings
        ADD COLUMN IF NOT EXISTS use_ai_review_moderation BOOLEAN NOT NULL DEFAULT false;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE shop_settings
        DROP COLUMN IF EXISTS use_ai_review_moderation;
    `);
  }
}
