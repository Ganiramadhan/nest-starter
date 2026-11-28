import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateItems1795801081470 implements MigrationInterface {
  name = 'CreateItems1795801081470';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "items" ("id" uuid NOT NULL, "name" character varying(120) NOT NULL, "description" character varying(1000) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "uq_items_name" UNIQUE ("name"), CONSTRAINT "pk_items" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_items_created_at_id" ON "items"  ("created_at", "id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_items_created_at_id"`);
    await queryRunner.query(`DROP TABLE "items"`);
  }
}
