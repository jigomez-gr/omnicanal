ALTER TABLE "representative_artists" ADD COLUMN IF NOT EXISTS "mutual_agreement_confirmed" boolean DEFAULT true NOT NULL;
