import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropProductLanding1790500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- The manual landing text is replaced by AI landings (product_ai_landings).
      ALTER TABLE products
        DROP COLUMN IF EXISTS landing;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Restores the column only: the dropped text cannot be recovered.
    await queryRunner.query(`
      ALTER TABLE products
        ADD COLUMN IF NOT EXISTS landing TEXT NULL;
    `);
  }
}
