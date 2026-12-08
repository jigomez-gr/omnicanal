import "server-only";
import { ilike } from "drizzle-orm";
import { db } from "@/db";
import { artists, representatives, venues } from "@/db/schema/flamenco";
import type { ArtistDiscipline, VenueKind } from "@/lib/flamenco/catalog";
import {
  prospectCardSchema,
  saveProspectToCrmSchema,
  searchArtistsSchema,
  searchEntitiesSchema,
  searchPlacesSchema,
  type ProspectDetail,
  type ProspectDiagnostic,
} from "@/lib/prospeccion/types";
import { PERMISSIONS, type Actor } from "@/lib/permissions";
import { getRateLimiter, type RateLimiter } from "@/server/adapters";
import { parseInput, RateLimitError } from "@/server/errors";
import { buildProspectDetail, type BuildProspectDetailDeps } from "@/server/prospeccion";
import {
  diagnoseProspect,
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

function mapToVenueKind(tipo: string, mode: "salas" | "entidades"): VenueKind {
  const t = tipo.toLowerCase();
  if (/administraci|ayuntamiento|diputaci|consejer|ministerio/.test(t)) return "administracion";
  if (/ateneo/.test(t)) return "ateneo";
  if (/pe[ñn]a/.test(t)) return "pena_flamenca";
  if (/teatro|auditorio/.test(t)) return "teatro";
  if (/festival/.test(t)) return "festival";
  if (/tablao/.test(t)) return "tablao";
  if (/concierto/.test(t)) return "sala_conciertos";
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
  return searchArtistsWeb(input, deps);
}

export async function searchProspectsEntities(
  actor: Actor,
  rawInput: unknown,
  deps: ProspeccionAiDeps & { limiter?: RateLimiter } = {},
) {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const input = parseInput(searchEntitiesSchema, rawInput);
  await enforceSearchLimit(actor.userId, deps.limiter);
  return searchEntitiesWeb(input, deps);
}

export async function inspectProspectDetail(
  actor: Actor,
  rawInput: unknown,
  deps: ProspeccionDataDeps = {},
): Promise<ProspectDetail> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  const card = parseInput(prospectCardSchema, rawInput);
  await enforceSearchLimit(actor.userId, deps.limiter);
  return buildProspectDetail(card, deps);
}

export async function generateProspectDiagnostic(
  actor: Actor,
  rawInput: { detail: ProspectDetail; signerName?: string },
  deps: ProspeccionAiDeps & { limiter?: RateLimiter } = {},
): Promise<ProspectDiagnostic> {
  assertCan(actor, PERMISSIONS.campaigns.manage);
  await enforceSearchLimit(actor.userId, deps.limiter);
  return diagnoseProspect(rawInput.detail, rawInput.signerName || actor.name || "Equipo Soniquete con Arte", deps);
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
    country: "España",
    countryCode: "ES",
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
