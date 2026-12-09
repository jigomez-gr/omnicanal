import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createProspectActivityType,
  deleteProspectActivityType,
  deleteProspectLead,
  generateProspectDiagnostic,
  generateProspectMeeting,
  generateProspectPrice,
  getProspectPreferences,
  inspectProspectDetail,
  listProspectActivityTypes,
  listProspectLeads,
  saveProspectPreferences,
  saveProspectToCrm,
  searchProspectsArtists,
  searchProspectsEntities,
  searchProspectsPlaces,
  updateProspectActivityType,
  updateProspectLead,
  upsertProspectLead,
} from "@/data/prospeccion";
import type { ProspectCalculo, ProspectDetail } from "@/lib/prospeccion/types";
import { AppError } from "@/server/errors";
import { requireActor } from "@/server/session";

const rpcSchema = z.object({
  action: z.enum([
    "search_places",
    "search_artists",
    "search_entities",
    "inspect",
    "diagnostic",
    "meeting",
    "price",
    "list_leads",
    "upsert_lead",
    "update_lead",
    "delete_lead",
    "get_prefs",
    "save_prefs",
    "save_crm",
    "list_activity_types",
    "create_activity_type",
    "update_activity_type",
    "delete_activity_type",
  ]),
  payload: z.unknown().optional(),
});

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    const raw = await request.json();
    const { action, payload } = rpcSchema.parse(raw);

    switch (action) {
      case "search_places":
        return NextResponse.json(await searchProspectsPlaces(actor, payload));
      case "search_artists":
        return NextResponse.json(await searchProspectsArtists(actor, payload));
      case "search_entities":
        return NextResponse.json(await searchProspectsEntities(actor, payload));
      case "inspect":
        return NextResponse.json(await inspectProspectDetail(actor, payload));
      case "diagnostic":
        return NextResponse.json(
          await generateProspectDiagnostic(actor, payload as { detail: ProspectDetail; signerName?: string }),
        );
      case "meeting":
        return NextResponse.json(
          await generateProspectMeeting(actor, payload as { detail: ProspectDetail }),
        );
      case "price":
        return NextResponse.json(
          await generateProspectPrice(
            actor,
            payload as { detail: ProspectDetail; calculo: ProspectCalculo; moneda?: "€" | "$" },
          ),
        );
      case "list_leads":
        return NextResponse.json(await listProspectLeads(actor));
      case "upsert_lead":
        return NextResponse.json(await upsertProspectLead(actor, payload as ProspectDetail));
      case "update_lead":
        return NextResponse.json(await updateProspectLead(actor, payload));
      case "delete_lead":
        return NextResponse.json(await deleteProspectLead(actor, String((payload as { id?: string })?.id ?? "")));
      case "get_prefs":
        return NextResponse.json(await getProspectPreferences(actor));
      case "save_prefs":
        return NextResponse.json(await saveProspectPreferences(actor, payload));
      case "save_crm":
        return NextResponse.json(await saveProspectToCrm(actor, payload));
      case "list_activity_types":
        return NextResponse.json(await listProspectActivityTypes(actor));
      case "create_activity_type":
        return NextResponse.json(await createProspectActivityType(actor, payload));
      case "update_activity_type":
        return NextResponse.json(await updateProspectActivityType(actor, payload));
      case "delete_activity_type":
        return NextResponse.json(await deleteProspectActivityType(actor, String((payload as { id?: string })?.id ?? "")));
    }
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.userMessage }, { status: err.status });
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : "Error inesperado en prospección.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
