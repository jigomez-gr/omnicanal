// Prospecting leads & commercial workflow persistence (Phase 21: [PROS-08]–[PROS-14]).
import { index, integer, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { bool, EMPTY_JSON_ARRAY, id, json, timestamps } from "./columns";

export const prospectActivityTypes = pgTable(
  "prospect_activity_types",
  {
    id: id(),
    nombre: text("nombre").notNull(),
    descripcion: text("descripcion").notNull().default(""),
    esFlamenco: bool("es_flamenco").notNull().default(false),
    tiposNegocio: json<string[]>("tipos_negocio").notNull().default(EMPTY_JSON_ARRAY),
    paisPorDefecto: text("pais_por_defecto").notNull().default("España"),
    ciudadesSugeridas: json<string[]>("ciudades_sugeridas").notNull().default(EMPTY_JSON_ARRAY),
    enfoqueIa: text("enfoque_ia").notNull().default(""),
    promptIa: text("prompt_ia").notNull().default(""),
    mensajeBase: text("mensaje_base").notNull().default(""),
    contactoFirma: text("contacto_firma").notNull().default(""),
    activo: bool("activo").notNull().default(true),
    orden: integer("orden").notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("prospect_activity_types_nombre_uidx").on(t.nombre),
    index("prospect_activity_types_activo_idx").on(t.activo),
  ],
).enableRLS();

export const prospectLeads = pgTable(
  "prospect_leads",
  {
    id: id(),
    externalId: text("external_id").notNull(),
    mode: text("mode").notNull().default("salas"), // salas | artistas | entidades
    nombre: text("nombre").notNull(),
    tipo: text("tipo").notNull().default(""),
    direccion: text("direccion").notNull().default(""),
    telefono: text("telefono").notNull().default(""),
    correo: text("correo").notNull().default(""),
    web: text("web").notNull().default(""),
    estado: text("estado").notNull().default("pendiente"), // pendiente | contactado | demo | propuesta | ganado | descartado
    proximoPaso: text("proximo_paso").notNull().default(""),
    notas: text("notas").notNull().default(""),
    savedCrmType: text("saved_crm_type"), // venue | artist | null
    savedCrmId: text("saved_crm_id"),
    fichaJson: json<Record<string, unknown>>("ficha_json").notNull().default({}),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("prospect_leads_external_id_uidx").on(t.externalId),
    index("prospect_leads_mode_idx").on(t.mode),
    index("prospect_leads_estado_idx").on(t.estado),
  ],
).enableRLS();
