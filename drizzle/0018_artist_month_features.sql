CREATE TABLE IF NOT EXISTS "artist_month_features" (
	"id" text PRIMARY KEY NOT NULL,
	"artist_id" text NOT NULL,
	"year" varchar(4) NOT NULL,
	"month" varchar(2) NOT NULL,
	"urllandingartistames" varchar(1024) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "artist_month_features" ADD CONSTRAINT "artist_month_features_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "artist_month_features_artist_idx" ON "artist_month_features" USING btree ("artist_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "artist_month_features_period_idx" ON "artist_month_features" USING btree ("year","month");
