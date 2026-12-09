CREATE TABLE IF NOT EXISTS "prospect_activity_types" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text DEFAULT '' NOT NULL,
	"es_flamenco" boolean DEFAULT false NOT NULL,
	"tipos_negocio" json DEFAULT '[]'::json NOT NULL,
	"pais_por_defecto" text DEFAULT 'España' NOT NULL,
	"ciudades_sugeridas" json DEFAULT '[]'::json NOT NULL,
	"enfoque_ia" text DEFAULT '' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "prospect_activity_types" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "prospect_activity_types_nombre_uidx" ON "prospect_activity_types" USING btree ("nombre");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "prospect_activity_types_activo_idx" ON "prospect_activity_types" USING btree ("activo");
