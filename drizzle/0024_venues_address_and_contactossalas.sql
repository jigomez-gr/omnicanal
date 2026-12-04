ALTER TABLE "venues" ADD COLUMN IF NOT EXISTS "country_code" varchar(2) DEFAULT 'ES' NOT NULL;
--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN IF NOT EXISTS "country_name" text DEFAULT 'España' NOT NULL;
--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN IF NOT EXISTS "street_address" text;
--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN IF NOT EXISTS "postal_code" varchar(20);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "contactossalas" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"cargo" text DEFAULT '' NOT NULL,
	"nombre_apellidos" text NOT NULL,
	"movil" text,
	"email" text,
	"texto_libre" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "contactossalas" ADD CONSTRAINT "contactossalas_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contactossalas_venue_idx" ON "contactossalas" USING btree ("venue_id");
