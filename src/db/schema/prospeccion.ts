// Prospecting leads & commercial workflow persistence (Phase 21: [PROS-08]–[PROS-14]).
import { index, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { id, json, timestamps } from "./columns";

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
