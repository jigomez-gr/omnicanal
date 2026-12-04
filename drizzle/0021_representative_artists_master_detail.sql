ALTER TABLE "representatives" ADD COLUMN IF NOT EXISTS "can_discuss_money_directly" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "representative_artists" (
	"id" text PRIMARY KEY NOT NULL,
	"representative_id" text NOT NULL,
	"artist_id" text NOT NULL,
	"commission_percent" integer DEFAULT 0 NOT NULL,
	"can_discuss_money_directly" boolean,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "representative_artists" ADD CONSTRAINT "representative_artists_representative_id_representatives_id_fk" FOREIGN KEY ("representative_id") REFERENCES "public"."representatives"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "representative_artists" ADD CONSTRAINT "representative_artists_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "representative_artists_rep_idx" ON "representative_artists" USING btree ("representative_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "representative_artists_artist_idx" ON "representative_artists" USING btree ("artist_id");
