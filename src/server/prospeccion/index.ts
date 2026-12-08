import "server-only";
import { markReviewComplaints, scoreProspect } from "@/lib/prospeccion/scoring";
import type { ProspectCard, ProspectDetail, ProspectReview } from "@/lib/prospeccion/types";
import {
  extractEntityContact,
  extractRepresentativeContact,
  type ProspeccionAiDeps,
} from "./openrouter";
import { getGooglePlaceDetail, type PlacesDeps } from "./places";
import { analyzeProspectWebsite, type AnalyzeWebDeps } from "./web";

export type BuildProspectDetailDeps = PlacesDeps & ProspeccionAiDeps & AnalyzeWebDeps;

export async function buildProspectDetail(
  baseCard: ProspectCard,
  deps: BuildProspectDetailDeps = {},
): Promise<ProspectDetail> {
  let enriched: ProspectCard & { horario?: string[]; reseñas?: ProspectReview[] } = { ...baseCard };

  if (baseCard.mode === "salas" && !baseCard.id.startsWith("art_") && !baseCard.id.startsWith("ent_")) {
    try {
      const place = await getGooglePlaceDetail(baseCard.id, deps);
      enriched = {
        ...enriched,
        ...place,
        reseñas: markReviewComplaints(place.reseñas),
      };
    } catch {
      // Si falla Google Places detail, seguimos con los datos base de la tarjeta
    }
  }

  const analisisWeb = await analyzeProspectWebsite(enriched.web || "", deps);

  if (enriched.mode === "artistas") {
    const rep = await extractRepresentativeContact(enriched, analisisWeb, deps);
    if (rep) {
      if (rep.representante && !enriched.representante) enriched.representante = rep.representante;
      if (rep.agencia) enriched.agencia = rep.agencia;
      if (rep.emailContratacion && !enriched.correo) enriched.correo = rep.emailContratacion;
      if (rep.telefonoContratacion && !enriched.telefono) enriched.telefono = rep.telefonoContratacion;
    }
  } else if (enriched.mode === "entidades") {
    const ent = await extractEntityContact(enriched, analisisWeb, deps);
    if (ent) {
      if (ent.responsable && !enriched.responsable) enriched.responsable = ent.responsable;
      if (ent.organismo && !enriched.organismo) enriched.organismo = ent.organismo;
      if (ent.emailContacto && !enriched.correo) enriched.correo = ent.emailContacto;
      if (ent.telefonoContacto && !enriched.telefono) enriched.telefono = ent.telefonoContacto;
    }
  }

  if (!enriched.correo && analisisWeb.correos.length > 0) {
    enriched.correo = analisisWeb.correos[0];
  }
  if (!enriched.telefono && analisisWeb.telefonos.length > 0) {
    enriched.telefono = analisisWeb.telefonos[0];
  }

  const puntuacion = scoreProspect({
    resenas: enriched.resenas,
    reviews: enriched.reseñas,
    analisisWeb,
  });

  return {
    ...enriched,
    analisisWeb,
    puntuacion,
    diagnostico: null,
  };
}
