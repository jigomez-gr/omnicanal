import "server-only";
import { asc, desc, eq, ilike } from "drizzle-orm";
import { db } from "@/db";
import { appKv } from "@/db/schema/settings";
import { artists, representatives, venues } from "@/db/schema/flamenco";
import { prospectActivityTypes, prospectLeads } from "@/db/schema/prospeccion";
import type { ArtistDiscipline, VenueKind } from "@/lib/flamenco/catalog";
import {
  PROSPECT_STATE_LABELS,
  activityTypeInputSchema,
  prospectCalculoSchema,
  prospectCardSchema,
  saveProspectPreferencesSchema,
  saveProspectToCrmSchema,
  searchArtistsSchema,
  searchEntitiesSchema,
  searchPlacesSchema,
  updateProspectLeadSchema,
  type ProspectActivityTypeRecord,
  type ProspectCalculo,
  type ProspectDetail,
  type ProspectDiagnostic,
  type ProspectLeadRecord,
  type ProspectMeeting,
  type ProspectPrecioIA,
  type ProspectPreferences,
  type ProspectState,
} from "@/lib/prospeccion/types";
import { PERMISSIONS, type Actor } from "@/lib/permissions";
import { getRateLimiter, type RateLimiter } from "@/server/adapters";
import { NotFoundError, parseInput, RateLimitError, ValidationError } from "@/server/errors";
import { buildProspectDetail, type BuildProspectDetailDeps } from "@/server/prospeccion";
import { createProspectsExcel } from "@/server/prospeccion/excel";
import {
  diagnoseProspect,
  prepareMeeting,
  recommendPrice,
  searchArtistsWeb,
  searchEntitiesWeb,
  type ProspeccionAiDeps,
} from "@/server/prospeccion/openrouter";
import { searchGooglePlaces, type PlacesDeps } from "@/server/prospeccion/places";
import { writeAudit } from "./audit";
import {
  createFlamencoArtist,
  createFlamencoRepresentative,
  createFlamencoVenue,
} from "./flamenco";
import { assertCan } from "./guard";

export type ProspeccionDataDeps = BuildProspectDetailDeps & {
  limiter?: RateLimiter;
};

async function enforceSearchLimit(userId: string, limiter?: RateLimiter): Promise<void> {
  const rl = limiter ?? getRateLimiter();
  const res = await rl.hit(`prospeccion:search:${userId}`, 30, 60_000);
  if (!res.allowed) {
    throw new RateLimitError("Has hecho demasiadas búsquedas seguidas. Espera un minuto y vuelve a intentarlo.");
  }
}

function mapToVenueKind(tipo: string, mode: "salas" | "entidades"): string {
  const clean = tipo.trim();
  const t = clean.toLowerCase();
  if (/administraci|ayuntamiento|diputaci|consejer|ministerio/.test(t)) return "administracion";
  if (/ateneo/.test(t)) return "ateneo";
  if (/pe[ñn]a/.test(t)) return "pena_flamenca";
  if (/teatro|auditorio/.test(t)) return "teatro";
  if (/festival/.test(t)) return "festival";
  if (/tablao/.test(t)) return "tablao";
  if (/concierto/.test(t)) return "sala_conciertos";
  if (/sala.*flamenc/.test(t)) return "sala_flamenco";
  if (/centro.*cultural/.test(t)) return "centro_cultural";
  if (clean) return clean.slice(0, 120);
  return mode === "entidades" ? "ateneo" : "sala_flamenco";
}

function mapToArtistDiscipline(tipo: string): ArtistDiscipline {
  const t = tipo.toLowerCase();
  if (/baila/.test(t)) return "baile";
  if (/guitar|toque/.test(t)) return "toque";
  if (/percus/.test(t)) return "percusion";
  if (/compa[ñn][íi]a|cuadro/.test(t)) return "cuadro";
  return "cante";
}

function inferCity(rawLocation: string): string {
  const clean = rawLocation.trim();
  if (!clean) return "Madrid";
  const parts = clean.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    // Si viene "Calle X, 28001 Madrid, España", cogemos la penúltima parte sin código postal
    const candidate = parts[parts.length - 2].replace(/^\d{4,5}\s+/, "").trim();
    if (candidate) return candidate.slice(0, 120);
  }
  return parts[0].replace(/^\d{4,5}\s+/, "").slice(0, 120) || "Madrid";
}

function inferCountry(rawAddress: string, rawCountry: string): { country: string; countryCode: string } {
  const haystack = `${rawCountry} ${rawAddress}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/puerto rico|\bpr\b/.test(haystack)) return { country: "Puerto Rico", countryCode: "PR" };
  if (/estados unidos|united states|\busa\b/.test(haystack)) return { country: "Estados Unidos", countryCode: "US" };
  if (/mexico/.test(haystack)) return { country: "México", countryCode: "MX" };
  if (/colombia/.test(haystack)) return { country: "Colombia", countryCode: "CO" };
  if (/argentina/.test(haystack)) return { country: "Argentina", countryCode: "AR" };
  if (/chile/.test(haystack)) return { country: "Chile", countryCode: "CL" };
  if (/peru/.test(haystack)) return { country: "Perú", countryCode: "PE" };
  if (/republica dominicana/.test(haystack)) return { country: "República Dominicana", countryCode: "DO" };
  if (/portugal/.test(haystack)) return { country: "Portugal", countryCode: "PT" };
  if (/francia|france/.test(haystack)) return { country: "Francia", countryCode: "FR" };
  if (/reino unido|united kingdom/.test(haystack)) return { country: "Reino Unido", countryCode: "GB" };
  return { country: rawCountry.trim() || "España", countryCode: "ES" };
}

function extractInstagramHandle(url: string): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    const seg = u.pathname.split("/").filter(Boolean)[0];
    return seg ? `@${seg.replace(/^@/, "")}` : "";
  } catch {
    return "";
  }
}

export async function searchProspectsPlaces(
  actor: Actor,
  rawInput: unknown,
  deps: PlacesDeps & { limiter?: RateLimiter } = {},
) {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(searchPlacesSchema, rawInput);
  await enforceSearchLimit(actor.userId, deps.limiter);
  return searchGooglePlaces(input, deps);
}

export async function searchProspectsArtists(
  actor: Actor,
  rawInput: unknown,
  deps: ProspeccionAiDeps & { limiter?: RateLimiter } = {},
) {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(searchArtistsSchema, rawInput);
  await enforceSearchLimit(actor.userId, deps.limiter);
  const act = input.activityTypeId ? await findActivityTypeById(input.activityTypeId) : null;
  const res = await searchArtistsWeb(
    {
      ...input,
      activityName: act?.nombre,
      activityFocus: act?.enfoqueIa,
      esFlamenco: act ? act.esFlamenco : true,
    },
    deps,
  );
  if (act) {
    res.negocios = res.negocios.map((n) => ({
      ...n,
      activityTypeId: act.id,
      activityTypeName: act.nombre,
    }));
  }
  return res;
}

export async function searchProspectsEntities(
  actor: Actor,
  rawInput: unknown,
  deps: ProspeccionAiDeps & { limiter?: RateLimiter } = {},
) {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(searchEntitiesSchema, rawInput);
  await enforceSearchLimit(actor.userId, deps.limiter);
  const act = input.activityTypeId ? await findActivityTypeById(input.activityTypeId) : null;
  const res = await searchEntitiesWeb(
    {
      ...input,
      activityName: act?.nombre,
      activityFocus: act?.enfoqueIa,
      esFlamenco: act ? act.esFlamenco : true,
    },
    deps,
  );
  if (act) {
    res.negocios = res.negocios.map((n) => ({
      ...n,
      activityTypeId: act.id,
      activityTypeName: act.nombre,
    }));
  }
  return res;
}

export async function inspectProspectDetail(
  actor: Actor,
  rawInput: unknown,
  deps: ProspeccionDataDeps = {},
): Promise<ProspectDetail> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const card = parseInput(prospectCardSchema, rawInput);
  await enforceSearchLimit(actor.userId, deps.limiter);
  const detail = await buildProspectDetail(card, deps);

  const existing = await getProspectLeadByIdOrExternal(actor, card.id);
  if (existing) {
    return {
      ...detail,
      leadId: existing.id,
      estado: existing.estado,
      proximoPaso: existing.proximoPaso,
      notas: existing.notas,
      savedCrmType: existing.savedCrmType,
      savedCrmId: existing.savedCrmId,
      misterioso: existing.ficha.misterioso,
      calculo: existing.ficha.calculo,
      preparacion: existing.ficha.preparacion,
      precios: existing.ficha.precios,
      precioIA: existing.ficha.precioIA,
      diagnostico: existing.ficha.diagnostico ?? detail.diagnostico,
      reunion: existing.ficha.reunion ?? detail.reunion,
      historial: existing.ficha.historial,
    };
  }
  return detail;
}

export async function generateProspectDiagnostic(
  actor: Actor,
  rawInput: { detail: ProspectDetail; signerName?: string },
  deps: ProspeccionAiDeps & { limiter?: RateLimiter } = {},
): Promise<ProspectDiagnostic> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  await enforceSearchLimit(actor.userId, deps.limiter);
  const act = await resolveActivityContextForDetail(rawInput.detail);
  const defaultSigner =
    act && !act.esFlamenco ? actor.name || act.nombre : actor.name || "Equipo Soniquete con Arte";
  return diagnoseProspect(rawInput.detail, rawInput.signerName || defaultSigner, deps, act);
}

export async function saveProspectToCrm(actor: Actor, rawInput: unknown) {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(saveProspectToCrmSchema, rawInput);

  if (input.mode === "artistas") {
    const [existingArtist] = await db
      .select({ id: artists.id, artisticName: artists.artisticName })
      .from(artists)
      .where(ilike(artists.artisticName, input.nombre))
      .limit(1);

    if (existingArtist) {
      return {
        alreadyExisted: true,
        entityType: "artist" as const,
        id: existingArtist.id,
        name: existingArtist.artisticName,
      };
    }

    let representativeId: string | null = null;
    const repName = input.representante.trim() || input.agencia.trim();
    if (repName) {
      const [existingRep] = await db
        .select({ id: representatives.id })
        .from(representatives)
        .where(ilike(representatives.fullName, repName))
        .limit(1);

      if (existingRep) {
        representativeId = existingRep.id;
      } else {
        const createdRep = await createFlamencoRepresentative(actor, {
          fullName: repName.slice(0, 160),
          agencyName: input.agencia.trim().slice(0, 160) || undefined,
          roleKind: "manager",
          city: inferCity(input.residencia || input.direccion),
          email: input.correo || undefined,
          phone: input.telefono || undefined,
          websiteUrl: input.web || undefined,
          notes: "Creado desde Asistente de Buscar Clientes",
        });
        representativeId = createdRep.id;
      }
    }

    const createdArtist = await createFlamencoArtist(actor, {
      artisticName: input.nombre.slice(0, 160),
      discipline: mapToArtistDiscipline(input.tipo),
      biography: input.resumen || `Ficha incorporada desde Asistente de Buscar Clientes.`,
      styles: input.palos.length > 0 ? input.palos.slice(0, 10) : ["Soleá", "Bulerías", "Alegrías"],
      city: inferCity(input.residencia || input.direccion),
      streetAddress: input.direccion.slice(0, 260) || undefined,
      phone: input.telefono || undefined,
      email: input.correo || undefined,
      websiteUrl: input.web || undefined,
      instagramHandle: extractInstagramHandle(input.redesInstagram) || undefined,
      instagramUrl: input.redesInstagram || undefined,
      facebookUrl: input.redesFacebook || undefined,
      representativeId,
      selfRepresented: !representativeId,
    });

    await writeAudit({
      actor,
      action: "prospeccion.save_artist",
      targetType: "flamenco_artist",
      targetId: createdArtist.id,
      metadata: { nombre: createdArtist.artisticName, representativeId },
    });

    return {
      alreadyExisted: false,
      entityType: "artist" as const,
      id: createdArtist.id,
      name: createdArtist.artisticName,
    };
  }

  // Salas o Entidades culturales -> se guardan en Salas (venues) + contacto de sala + Contacts
  const [existingVenue] = await db
    .select({ id: venues.id, name: venues.name })
    .from(venues)
    .where(ilike(venues.name, input.nombre))
    .limit(1);

  if (existingVenue) {
    return {
      alreadyExisted: true,
      entityType: "venue" as const,
      id: existingVenue.id,
      name: existingVenue.name,
    };
  }

  const venueKind = mapToVenueKind(input.tipo, input.mode);
  const city = inferCity(input.ubicacion || input.direccion);
  const { country, countryCode } = inferCountry(input.direccion, input.pais);
  const contactName = input.responsable.trim() || input.organismo.trim() || `Programación ${input.nombre}`;
  const hasContactInfo = Boolean(input.responsable.trim() || input.correo.trim() || input.telefono.trim());

  const notesParts = [
    input.resumen,
    input.organismo ? `Organismo: ${input.organismo}` : "",
    input.subvencionesActividad ? `Actividad / Subvenciones: ${input.subvencionesActividad}` : "",
    "Incorporado desde Asistente de Buscar Clientes.",
  ].filter(Boolean);

  const createdVenue = await createFlamencoVenue(actor, {
    name: input.nombre.slice(0, 160),
    kind: venueKind,
    city,
    province: city,
    country,
    countryCode,
    streetAddress: input.direccion.slice(0, 260) || undefined,
    programmerName: contactName.slice(0, 160),
    email: input.correo || undefined,
    phone: input.telefono || undefined,
    websiteUrl: input.web || undefined,
    instagramHandle: extractInstagramHandle(input.redesInstagram) || undefined,
    notes: notesParts.join("\n").slice(0, 4000),
    contacts: hasContactInfo
      ? [
          {
            cargo: input.organismo.slice(0, 120) || "Programación / Contacto",
            nombreApellidos: contactName.slice(0, 160),
            movil: input.telefono || undefined,
            email: input.correo || undefined,
            textoLibre: input.subvencionesActividad.slice(0, 500),
          },
        ]
      : undefined,
  });

  await writeAudit({
    actor,
    action: "prospeccion.save_venue",
    targetType: "flamenco_venue",
    targetId: createdVenue.id,
    metadata: { nombre: createdVenue.name, mode: input.mode, kind: venueKind },
  });

  return {
    alreadyExisted: false,
    entityType: "venue" as const,
    id: createdVenue.id,
    name: createdVenue.name,
  };
}

// ─── Flujo comercial: Reunión, Precio IA, Preferencias, Lista de seguimiento y Excel ─────────────────────

const PREFS_KV_KEY = "prospeccion.preferencias";

const DEFAULT_PREFERENCES: ProspectPreferences = {
  moneda: "€",
  implantacion: 900,
  cuota: 150,
  incluye: [
    "Asistente de IA configurado con vuestros servicios, precios y horario",
    "Atención automática en WhatsApp y chat web las 24 horas",
    "Gestión de reservas/consultas y aviso al equipo cuando hace falta",
    "Panel de conversaciones y seguimiento mensual",
  ].join("\n"),
  contacto: "soniqueteflamenco@soniqueteflamenco.com · soniqueteflamenco.com",
  impuestos: "IVA no incluido.",
};

function mapRowToLeadRecord(row: typeof prospectLeads.$inferSelect): ProspectLeadRecord {
  const fichaJson = (row.fichaJson ?? {}) as Partial<ProspectDetail>;
  const ficha: ProspectDetail = {
    id: row.externalId,
    mode: (row.mode as ProspectLeadRecord["mode"]) || "salas",
    nombre: row.nombre,
    tipo: row.tipo,
    direccion: row.direccion,
    telefono: row.telefono,
    telefonoInternacional: (fichaJson.telefonoInternacional as string) || row.telefono,
    correo: row.correo,
    web: row.web,
    maps: (fichaJson.maps as string) || "",
    valoracion: typeof fichaJson.valoracion === "number" ? fichaJson.valoracion : null,
    resenas: typeof fichaJson.resenas === "number" ? fichaJson.resenas : 0,
    estadoNegocio: (fichaJson.estadoNegocio as string) || "OPERATIONAL",
    analisisWeb: fichaJson.analisisWeb ?? {
      tieneWeb: Boolean(row.web),
      accesible: false,
      esRedSocial: null,
      https: row.web.startsWith("https"),
      movil: null,
      chat: null,
      whatsapp: null,
      reservas: null,
      reservaPosible: false,
      correos: row.correo ? [row.correo] : [],
      telefonos: row.telefono ? [row.telefono] : [],
      redes: {},
      titulo: "",
      descripcion: "",
      texto: "",
      textoContratacion: "",
      paginasLeidas: [],
    },
    puntuacion: fichaJson.puntuacion ?? { total: 10, nivel: "baja", motivos: [] },
    ...fichaJson,
    estado: row.estado as ProspectState,
    proximoPaso: row.proximoPaso,
    notas: row.notas,
    leadId: row.id,
    savedCrmType: row.savedCrmType,
    savedCrmId: row.savedCrmId,
  };

  return {
    id: row.id,
    externalId: row.externalId,
    mode: ficha.mode,
    nombre: row.nombre,
    tipo: row.tipo,
    direccion: row.direccion,
    telefono: row.telefono,
    correo: row.correo,
    web: row.web,
    estado: row.estado as ProspectState,
    proximoPaso: row.proximoPaso,
    notas: row.notas,
    savedCrmType: row.savedCrmType,
    savedCrmId: row.savedCrmId,
    ficha,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getProspectPreferences(actor: Actor): Promise<ProspectPreferences> {
  assertCan(actor, PERMISSIONS.campaigns.view);
  const [row] = await db.select().from(appKv).where(eq(appKv.key, PREFS_KV_KEY)).limit(1);
  if (!row || !row.value || typeof row.value !== "object") {
    return DEFAULT_PREFERENCES;
  }
  const parsed = saveProspectPreferencesSchema.safeParse(row.value);
  return parsed.success ? parsed.data : DEFAULT_PREFERENCES;
}

export async function saveProspectPreferences(
  actor: Actor,
  rawInput: unknown,
): Promise<ProspectPreferences> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(saveProspectPreferencesSchema, rawInput);
  const [existing] = await db.select({ id: appKv.id }).from(appKv).where(eq(appKv.key, PREFS_KV_KEY)).limit(1);
  if (existing) {
    await db
      .update(appKv)
      .set({ value: input, updatedAt: new Date() })
      .where(eq(appKv.id, existing.id));
  } else {
    await db.insert(appKv).values({ key: PREFS_KV_KEY, value: input });
  }
  return input;
}

export async function listProspectLeads(actor: Actor): Promise<ProspectLeadRecord[]> {
  assertCan(actor, PERMISSIONS.campaigns.view);
  const rows = await db.select().from(prospectLeads).orderBy(desc(prospectLeads.updatedAt));
  return rows.map(mapRowToLeadRecord);
}

export async function getProspectLeadByIdOrExternal(
  actor: Actor,
  idOrExternal: string,
): Promise<ProspectLeadRecord | null> {
  assertCan(actor, PERMISSIONS.campaigns.view);
  const [byId] = await db.select().from(prospectLeads).where(eq(prospectLeads.id, idOrExternal)).limit(1);
  if (byId) return mapRowToLeadRecord(byId);
  const [byExt] = await db
    .select()
    .from(prospectLeads)
    .where(eq(prospectLeads.externalId, idOrExternal))
    .limit(1);
  return byExt ? mapRowToLeadRecord(byExt) : null;
}

export async function upsertProspectLead(
  actor: Actor,
  detail: ProspectDetail,
): Promise<ProspectLeadRecord> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const [existing] = await db
    .select()
    .from(prospectLeads)
    .where(eq(prospectLeads.externalId, detail.id))
    .limit(1);

  if (existing) {
    const mergedJson = {
      ...((existing.fichaJson ?? {}) as Record<string, unknown>),
      ...(detail as unknown as Record<string, unknown>),
    };
    const [updated] = await db
      .update(prospectLeads)
      .set({
        nombre: detail.nombre,
        tipo: detail.tipo || existing.tipo,
        direccion: detail.direccion || existing.direccion,
        telefono: detail.telefono || existing.telefono,
        correo: detail.correo || existing.correo,
        web: detail.web || existing.web,
        fichaJson: mergedJson,
        updatedAt: new Date(),
      })
      .where(eq(prospectLeads.id, existing.id))
      .returning();
    return mapRowToLeadRecord(updated);
  }

  const [created] = await db
    .insert(prospectLeads)
    .values({
      externalId: detail.id,
      mode: detail.mode,
      nombre: detail.nombre,
      tipo: detail.tipo || "",
      direccion: detail.direccion || "",
      telefono: detail.telefono || "",
      correo: detail.correo || "",
      web: detail.web || "",
      estado: detail.estado || "pendiente",
      proximoPaso: detail.proximoPaso || "",
      notas: detail.notas || "",
      fichaJson: detail as unknown as Record<string, unknown>,
    })
    .returning();

  return mapRowToLeadRecord(created);
}

export async function updateProspectLead(
  actor: Actor,
  rawInput: unknown,
): Promise<ProspectLeadRecord> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(updateProspectLeadSchema, rawInput);

  let [existing] = await db
    .select()
    .from(prospectLeads)
    .where(eq(prospectLeads.externalId, input.externalId))
    .limit(1);

  if (!existing && input.fichaBase) {
    const base = input.fichaBase as Partial<ProspectDetail>;
    const [created] = await db
      .insert(prospectLeads)
      .values({
        externalId: input.externalId,
        mode: String(base.mode || "salas"),
        nombre: String(base.nombre || "Prospecto"),
        tipo: String(base.tipo || ""),
        direccion: String(base.direccion || ""),
        telefono: String(base.telefono || ""),
        correo: String(base.correo || ""),
        web: String(base.web || ""),
        estado: input.estado || "pendiente",
        proximoPaso: input.proximoPaso || "",
        notas: input.notas || "",
        fichaJson: base as Record<string, unknown>,
      })
      .returning();
    existing = created;
  }

  if (!existing) {
    throw new NotFoundError("No se ha encontrado la ficha en tu lista.");
  }

  const currentJson = (existing.fichaJson ?? {}) as Record<string, unknown>;
  const currentHistory = Array.isArray(currentJson.historial)
    ? (currentJson.historial as { fecha: string; tipo: string; texto: string }[])
    : [];

  const nextHistory = input.addHistory
    ? [
        {
          fecha: new Date().toISOString(),
          tipo: input.addHistory.tipo,
          texto: input.addHistory.texto,
        },
        ...currentHistory,
      ].slice(0, 50)
    : currentHistory;

  const nextJson: Record<string, unknown> = {
    ...currentJson,
    ...(input.misterioso !== undefined ? { misterioso: input.misterioso } : {}),
    ...(input.calculo !== undefined ? { calculo: input.calculo } : {}),
    ...(input.preparacion !== undefined ? { preparacion: input.preparacion } : {}),
    ...(input.precios !== undefined ? { precios: input.precios } : {}),
    ...(input.precioIA !== undefined ? { precioIA: input.precioIA } : {}),
    ...(input.diagnostico !== undefined ? { diagnostico: input.diagnostico } : {}),
    ...(input.reunion !== undefined ? { reunion: input.reunion } : {}),
    historial: nextHistory,
  };

  const [updated] = await db
    .update(prospectLeads)
    .set({
      ...(input.estado !== undefined ? { estado: input.estado } : {}),
      ...(input.proximoPaso !== undefined ? { proximoPaso: input.proximoPaso } : {}),
      ...(input.notas !== undefined ? { notas: input.notas } : {}),
      fichaJson: nextJson,
      updatedAt: new Date(),
    })
    .where(eq(prospectLeads.id, existing.id))
    .returning();

  return mapRowToLeadRecord(updated);
}

export async function deleteProspectLead(actor: Actor, id: string) {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  await db.delete(prospectLeads).where(eq(prospectLeads.id, id));
  return { ok: true };
}

export async function generateProspectMeeting(
  actor: Actor,
  rawInput: { detail: ProspectDetail },
  deps: ProspeccionAiDeps & { limiter?: RateLimiter } = {},
): Promise<ProspectMeeting> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  await enforceSearchLimit(actor.userId, deps.limiter);
  const act = await resolveActivityContextForDetail(rawInput.detail);
  return prepareMeeting(rawInput.detail, deps, act);
}

export async function generateProspectPrice(
  actor: Actor,
  rawInput: { detail: ProspectDetail; calculo: ProspectCalculo; moneda?: "€" | "$" },
  deps: ProspeccionAiDeps & { limiter?: RateLimiter } = {},
): Promise<ProspectPrecioIA> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const calculo = parseInput(prospectCalculoSchema, rawInput.calculo);
  await enforceSearchLimit(actor.userId, deps.limiter);
  return recommendPrice(rawInput.detail, calculo, rawInput.moneda || "€", deps);
}

export async function exportProspectLeadsExcel(actor: Actor): Promise<{
  buffer: Buffer;
  filename: string;
}> {
  assertCan(actor, PERMISSIONS.campaigns.view);
  const leads = await listProspectLeads(actor);
  const headers = [
    "Nombre",
    "Modo",
    "Tipo",
    "Estado",
    "Próximo paso",
    "Teléfono",
    "Correo",
    "Web",
    "Dirección",
    "Puntuación",
    "Notas",
    "Actualizado",
  ];
  const rows = leads.map((l) => [
    l.nombre,
    l.mode,
    l.tipo,
    PROSPECT_STATE_LABELS[l.estado] || l.estado,
    l.proximoPaso,
    l.telefono,
    l.correo,
    l.web,
    l.direccion,
    l.ficha.puntuacion?.total ?? 0,
    l.notas,
    l.updatedAt.slice(0, 10),
  ]);
  const widths = [30, 12, 22, 14, 28, 16, 26, 28, 34, 12, 36, 14];
  const buffer = createProspectsExcel(headers, rows, widths, "Buscar Clientes");
  return {
    buffer,
    filename: `prospeccion-clientes-${new Date().toISOString().slice(0, 10)}.xlsx`,
  };
}

// ─── Tabla configurable de Tipos / Actividades de prospección ([PROS-13], [PROS-14]) ───────────────────────

function mapActivityRow(row: typeof prospectActivityTypes.$inferSelect): ProspectActivityTypeRecord {
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    esFlamenco: row.esFlamenco,
    tiposNegocio: Array.isArray(row.tiposNegocio) ? row.tiposNegocio : [],
    paisPorDefecto: row.paisPorDefecto,
    ciudadesSugeridas: Array.isArray(row.ciudadesSugeridas) ? row.ciudadesSugeridas : [],
    enfoqueIa: row.enfoqueIa,
    promptIa: row.promptIa,
    mensajeBase: row.mensajeBase,
    contactoFirma: row.contactoFirma,
    activo: row.activo,
    orden: row.orden,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function resolveActivityContextForDetail(
  detail: ProspectDetail,
): Promise<ProspectActivityTypeRecord | null> {
  if (detail.activityTypeId) {
    const byId = await findActivityTypeById(detail.activityTypeId);
    if (byId) return byId;
  }
  if (detail.activityTypeName) {
    const [byName] = await db
      .select()
      .from(prospectActivityTypes)
      .where(ilike(prospectActivityTypes.nombre, detail.activityTypeName))
      .limit(1);
    if (byName) return mapActivityRow(byName);
  }
  return null;
}

async function ensureDefaultFlamencoActivityType(): Promise<void> {
  const existing = await db.select({ id: prospectActivityTypes.id }).from(prospectActivityTypes).limit(1);
  if (existing.length > 0) return;

  await db
    .insert(prospectActivityTypes)
    .values({
      nombre: "Flamenco y Música en vivo",
      descripcion: "Salas, tablaos, teatros, artistas flamencos, peñas e instituciones culturales (España y Puerto Rico).",
      esFlamenco: true,
      tiposNegocio: [
        "Teatro",
        "Sala de conciertos",
        "Centro de bellas artes",
        "Auditorio",
        "Club de música en vivo",
        "Tablao flamenco",
      ],
      paisPorDefecto: "España",
      ciudadesSugeridas: ["San Juan", "Ponce", "Mayagüez", "Caguas", "Bayamón", "Arecibo", "Carolina"],
      enfoqueIa: "Flamenco, copla, saetas y programación musical en teatros, tablaos, peñas y festivales.",
      promptIa: "",
      mensajeBase: "",
      contactoFirma: "soniqueteflamenco@soniqueteflamenco.com · soniqueteflamenco.com",
      activo: true,
      orden: 0,
    })
    .onConflictDoNothing();
}

async function findActivityTypeById(id: string): Promise<ProspectActivityTypeRecord | null> {
  const [row] = await db
    .select()
    .from(prospectActivityTypes)
    .where(eq(prospectActivityTypes.id, id))
    .limit(1);
  return row ? mapActivityRow(row) : null;
}

export async function listProspectActivityTypes(actor: Actor): Promise<ProspectActivityTypeRecord[]> {
  assertCan(actor, PERMISSIONS.campaigns.view);
  await ensureDefaultFlamencoActivityType();
  const rows = await db
    .select()
    .from(prospectActivityTypes)
    .orderBy(asc(prospectActivityTypes.orden), asc(prospectActivityTypes.nombre));
  return rows.map(mapActivityRow);
}

export async function createProspectActivityType(
  actor: Actor,
  rawInput: unknown,
): Promise<ProspectActivityTypeRecord> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  await ensureDefaultFlamencoActivityType();
  const input = parseInput(activityTypeInputSchema, rawInput);
  const [created] = await db
    .insert(prospectActivityTypes)
    .values({
      nombre: input.nombre,
      descripcion: input.descripcion,
      esFlamenco: false,
      tiposNegocio: input.tiposNegocio,
      paisPorDefecto: input.paisPorDefecto,
      ciudadesSugeridas: input.ciudadesSugeridas,
      enfoqueIa: input.enfoqueIa,
      promptIa: input.promptIa,
      mensajeBase: input.mensajeBase,
      contactoFirma: input.contactoFirma,
      activo: input.activo,
      orden: input.orden,
    })
    .returning();
  return mapActivityRow(created);
}

export async function updateProspectActivityType(
  actor: Actor,
  rawInput: unknown,
): Promise<ProspectActivityTypeRecord> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(activityTypeInputSchema, rawInput);
  if (!input.id) {
    throw new ValidationError("Falta el identificador del tipo de actividad.");
  }
  const [existing] = await db
    .select()
    .from(prospectActivityTypes)
    .where(eq(prospectActivityTypes.id, input.id))
    .limit(1);
  if (!existing) {
    throw new NotFoundError("No existe ese tipo de actividad.");
  }

  const [updated] = await db
    .update(prospectActivityTypes)
    .set({
      nombre: input.nombre,
      descripcion: input.descripcion,
      tiposNegocio: input.tiposNegocio,
      paisPorDefecto: input.paisPorDefecto,
      ciudadesSugeridas: input.ciudadesSugeridas,
      enfoqueIa: input.enfoqueIa,
      promptIa: input.promptIa,
      mensajeBase: input.mensajeBase,
      contactoFirma: input.contactoFirma,
      activo: existing.esFlamenco ? true : input.activo,
      orden: input.orden,
      updatedAt: new Date(),
    })
    .where(eq(prospectActivityTypes.id, existing.id))
    .returning();

  return mapActivityRow(updated);
}

export async function deleteProspectActivityType(actor: Actor, id: string) {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const [existing] = await db
    .select()
    .from(prospectActivityTypes)
    .where(eq(prospectActivityTypes.id, id))
    .limit(1);
  if (!existing) return { ok: true };
  if (existing.esFlamenco) {
    throw new ValidationError("El tipo base «Flamenco y Música en vivo» no se puede borrar.");
  }
  await db.delete(prospectActivityTypes).where(eq(prospectActivityTypes.id, id));
  return { ok: true };
}
