import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "events" ADD COLUMN "end_date" timestamp(3) with time zone;
  ALTER TABLE "venues_rels" ADD COLUMN "experiences_id" integer;
  ALTER TABLE "venues_rels" ADD CONSTRAINT "venues_rels_experiences_fk" FOREIGN KEY ("experiences_id") REFERENCES "public"."experiences"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "venues_rels_experiences_id_idx" ON "venues_rels" USING btree ("experiences_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "venues_rels" DROP CONSTRAINT "venues_rels_experiences_fk";
  
  DROP INDEX "venues_rels_experiences_id_idx";
  ALTER TABLE "events" DROP COLUMN "end_date";
  ALTER TABLE "venues_rels" DROP COLUMN "experiences_id";`)
}
