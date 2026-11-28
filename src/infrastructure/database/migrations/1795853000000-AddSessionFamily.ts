import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSessionFamily1795853000000 implements MigrationInterface {
  name = 'AddSessionFamily1795853000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "sessions" ADD "family_id" uuid`);
    // Each existing session becomes a family of its own.
    await queryRunner.query(`UPDATE "sessions" SET "family_id" = "id"`);
    await queryRunner.query(
      `ALTER TABLE "sessions" ALTER COLUMN "family_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sessions_family_id" ON "sessions"  ("family_id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_sessions_family_id"`);
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "family_id"`);
  }
}
