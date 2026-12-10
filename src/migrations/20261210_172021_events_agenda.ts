import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_events_blocks_media_block_variant" AS ENUM('inline', 'breakout', 'bleed');
  CREATE TYPE "public"."enum_events_type" AS ENUM('fiestas', 'recitales', 'arte', 'deportes', 'gastronomia');
  CREATE TYPE "public"."enum_events_status" AS ENUM('scheduled', 'postponed', 'cancelled');
  CREATE TABLE "events_blocks_text_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"content" jsonb NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "events_blocks_media_block_images" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar
  );
  
  CREATE TABLE "events_blocks_media_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"variant" "enum_events_blocks_media_block_variant" DEFAULT 'breakout',
  	"block_name" varchar
  );
  
  CREATE TABLE "events_blocks_quote_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"attribution" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_events_type" NOT NULL,
  	"has_page" boolean DEFAULT false,
  	"status" "enum_events_status" DEFAULT 'scheduled',
  	"date" timestamp(3) with time zone NOT NULL,
  	"start_time" varchar,
  	"end_time" varchar,
  	"venue_id" integer NOT NULL,
  	"organizer" varchar,
  	"tickets_url" varchar,
  	"tickets_seller" varchar,
  	"hero_image_id" integer,
  	"note_id" integer,
  	"source" varchar,
  	"verified_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "events_locales" (
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"published" boolean DEFAULT false,
  	"age_limit" varchar,
  	"tickets_note" varchar,
  	"tagline" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "events_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "venues" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"zone" varchar,
  	"address" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "venues_locales" (
  	"description" varchar,
  	"how_to_get" varchar,
  	"how_to_return" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "venues_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"places_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "events_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "venues_id" integer;
  ALTER TABLE "events_blocks_text_block" ADD CONSTRAINT "events_blocks_text_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_blocks_media_block_images" ADD CONSTRAINT "events_blocks_media_block_images_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_blocks_media_block_images" ADD CONSTRAINT "events_blocks_media_block_images_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events_blocks_media_block"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_blocks_media_block" ADD CONSTRAINT "events_blocks_media_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_blocks_quote_block" ADD CONSTRAINT "events_blocks_quote_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_note_id_articles_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_locales" ADD CONSTRAINT "events_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_texts" ADD CONSTRAINT "events_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "venues_locales" ADD CONSTRAINT "venues_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "venues_rels" ADD CONSTRAINT "venues_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "venues_rels" ADD CONSTRAINT "venues_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "events_blocks_text_block_order_idx" ON "events_blocks_text_block" USING btree ("_order");
  CREATE INDEX "events_blocks_text_block_parent_id_idx" ON "events_blocks_text_block" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_text_block_path_idx" ON "events_blocks_text_block" USING btree ("_path");
  CREATE INDEX "events_blocks_text_block_locale_idx" ON "events_blocks_text_block" USING btree ("_locale");
  CREATE INDEX "events_blocks_media_block_images_order_idx" ON "events_blocks_media_block_images" USING btree ("_order");
  CREATE INDEX "events_blocks_media_block_images_parent_id_idx" ON "events_blocks_media_block_images" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_media_block_images_locale_idx" ON "events_blocks_media_block_images" USING btree ("_locale");
  CREATE INDEX "events_blocks_media_block_images_image_idx" ON "events_blocks_media_block_images" USING btree ("image_id");
  CREATE INDEX "events_blocks_media_block_order_idx" ON "events_blocks_media_block" USING btree ("_order");
  CREATE INDEX "events_blocks_media_block_parent_id_idx" ON "events_blocks_media_block" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_media_block_path_idx" ON "events_blocks_media_block" USING btree ("_path");
  CREATE INDEX "events_blocks_media_block_locale_idx" ON "events_blocks_media_block" USING btree ("_locale");
  CREATE INDEX "events_blocks_quote_block_order_idx" ON "events_blocks_quote_block" USING btree ("_order");
  CREATE INDEX "events_blocks_quote_block_parent_id_idx" ON "events_blocks_quote_block" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_quote_block_path_idx" ON "events_blocks_quote_block" USING btree ("_path");
  CREATE INDEX "events_blocks_quote_block_locale_idx" ON "events_blocks_quote_block" USING btree ("_locale");
  CREATE INDEX "events_venue_idx" ON "events" USING btree ("venue_id");
  CREATE INDEX "events_hero_image_idx" ON "events" USING btree ("hero_image_id");
  CREATE INDEX "events_note_idx" ON "events" USING btree ("note_id");
  CREATE INDEX "events_updated_at_idx" ON "events" USING btree ("updated_at");
  CREATE INDEX "events_created_at_idx" ON "events" USING btree ("created_at");
  CREATE UNIQUE INDEX "events_slug_idx" ON "events_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "events_locales_locale_parent_id_unique" ON "events_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "events_texts_order_parent" ON "events_texts" USING btree ("order","parent_id");
  CREATE INDEX "venues_updated_at_idx" ON "venues" USING btree ("updated_at");
  CREATE INDEX "venues_created_at_idx" ON "venues" USING btree ("created_at");
  CREATE UNIQUE INDEX "venues_locales_locale_parent_id_unique" ON "venues_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "venues_rels_order_idx" ON "venues_rels" USING btree ("order");
  CREATE INDEX "venues_rels_parent_idx" ON "venues_rels" USING btree ("parent_id");
  CREATE INDEX "venues_rels_path_idx" ON "venues_rels" USING btree ("path");
  CREATE INDEX "venues_rels_places_id_idx" ON "venues_rels" USING btree ("places_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_venues_fk" FOREIGN KEY ("venues_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_events_id_idx" ON "payload_locked_documents_rels" USING btree ("events_id");
  CREATE INDEX "payload_locked_documents_rels_venues_id_idx" ON "payload_locked_documents_rels" USING btree ("venues_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "events_blocks_text_block" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_blocks_media_block_images" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_blocks_media_block" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_blocks_quote_block" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "venues" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "venues_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "venues_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "events_blocks_text_block" CASCADE;
  DROP TABLE "events_blocks_media_block_images" CASCADE;
  DROP TABLE "events_blocks_media_block" CASCADE;
  DROP TABLE "events_blocks_quote_block" CASCADE;
  DROP TABLE "events" CASCADE;
  DROP TABLE "events_locales" CASCADE;
  DROP TABLE "events_texts" CASCADE;
  DROP TABLE "venues" CASCADE;
  DROP TABLE "venues_locales" CASCADE;
  DROP TABLE "venues_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_events_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_venues_fk";
  
  DROP INDEX "payload_locked_documents_rels_events_id_idx";
  DROP INDEX "payload_locked_documents_rels_venues_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "events_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "venues_id";
  DROP TYPE "public"."enum_events_blocks_media_block_variant";
  DROP TYPE "public"."enum_events_type";
  DROP TYPE "public"."enum_events_status";`)
}
