import { notFound } from "next/navigation"
import { getProspectLeadByIdOrExternal, getProspectPreferences } from "@/data/prospeccion"
import { requirePageActor } from "@/server/session"
import { PropuestaPrintable } from "./_components/propuesta-printable"

export default async function PropuestaPage(props: { params: Promise<{ id: string }> }) {
  const actor = await requirePageActor()
  const { id } = await props.params
  const decodedId = decodeURIComponent(id)

  const [lead, prefs] = await Promise.all([
    getProspectLeadByIdOrExternal(actor, decodedId),
    getProspectPreferences(actor),
  ])

  if (!lead) {
    notFound()
  }

  return <PropuestaPrintable lead={lead} prefs={prefs} signerName={actor.name || "Equipo Soniquete con Arte"} />
}
