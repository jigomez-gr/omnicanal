CREATE TABLE IF NOT EXISTS "prospect_leads" (
	"id" text PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"mode" text DEFAULT 'salas' NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text DEFAULT '' NOT NULL,
	"direccion" text DEFAULT '' NOT NULL,
	"telefono" text DEFAULT '' NOT NULL,
	"correo" text DEFAULT '' NOT NULL,
	"web" text DEFAULT '' NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"proximo_paso" text DEFAULT '' NOT NULL,
	"notas" text DEFAULT '' NOT NULL,
	"saved_crm_type" text,
	"saved_crm_id" text,
	"ficha_json" json DEFAULT '{}'::json NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "prospect_leads" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "prospect_leads_external_id_uidx" ON "prospect_leads" USING btree ("external_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "prospect_leads_mode_idx" ON "prospect_leads" USING btree ("mode");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "prospect_leads_estado_idx" ON "prospect_leads" USING btree ("estado");
