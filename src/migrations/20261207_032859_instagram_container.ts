import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Only adds the container fields. The old job-schedule table and column stay: the server running
// the previous code still reads them until the deploy, and they are harmless afterwards
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "instagram_posts" ADD COLUMN IF NOT EXISTS "result_container_id" varchar;
  ALTER TABLE "instagram_posts" ADD COLUMN IF NOT EXISTS "result_container_at" timestamp(3) with time zone;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "instagram_posts" DROP COLUMN "result_container_id";
  ALTER TABLE "instagram_posts" DROP COLUMN "result_container_at";`)
}
