ALTER TABLE "prospect_activity_types" ADD COLUMN IF NOT EXISTS "prompt_ia" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "prospect_activity_types" ADD COLUMN IF NOT EXISTS "mensaje_base" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "prospect_activity_types" ADD COLUMN IF NOT EXISTS "contacto_firma" text DEFAULT '' NOT NULL;
