ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "country_code" varchar(2) DEFAULT 'ES' NOT NULL;
--> statement-breakpoint
ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "country_name" text DEFAULT 'España' NOT NULL;
--> statement-breakpoint
ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "street_address" text;
--> statement-breakpoint
ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "postal_code" varchar(20);
--> statement-breakpoint
ALTER TABLE "representatives" ADD COLUMN IF NOT EXISTS "country_code" varchar(2) DEFAULT 'ES' NOT NULL;
--> statement-breakpoint
ALTER TABLE "representatives" ADD COLUMN IF NOT EXISTS "country_name" text DEFAULT 'España' NOT NULL;
--> statement-breakpoint
ALTER TABLE "representatives" ADD COLUMN IF NOT EXISTS "street_address" text;
--> statement-breakpoint
ALTER TABLE "representatives" ADD COLUMN IF NOT EXISTS "postal_code" varchar(20);
