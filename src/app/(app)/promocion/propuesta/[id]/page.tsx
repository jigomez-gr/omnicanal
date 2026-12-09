import { notFound } from "next/navigation"
import {
  getProspectLeadByIdOrExternal,
  getProspectPreferences,
  listProspectActivityTypes,
} from "@/data/prospeccion"
import { requirePageActor } from "@/server/session"
import { PropuestaPrintable } from "./_components/propuesta-printable"

export default async function PropuestaPage(props: { params: Promise<{ id: string }> }) {
  const actor = await requirePageActor()
  const { id } = await props.params
  const decodedId = decodeURIComponent(id)

  const [lead, prefs, activityTypes] = await Promise.all([
    getProspectLeadByIdOrExternal(actor, decodedId),
    getProspectPreferences(actor),
    listProspectActivityTypes(actor),
  ])

  if (!lead) {
    notFound()
  }

  const matchedActivity = activityTypes.find(
    (t) =>
      (lead.ficha.activityTypeId && t.id === lead.ficha.activityTypeId) ||
      (lead.ficha.activityTypeName && t.nombre === lead.ficha.activityTypeName),
  )

  const effectivePrefs = matchedActivity?.contactoFirma
    ? { ...prefs, contacto: matchedActivity.contactoFirma }
    : prefs

  return (
    <PropuestaPrintable
      lead={lead}
      prefs={effectivePrefs}
      signerName={actor.name || (matchedActivity && !matchedActivity.esFlamenco ? matchedActivity.nombre : "Equipo Soniquete con Arte")}
    />
  )
}
