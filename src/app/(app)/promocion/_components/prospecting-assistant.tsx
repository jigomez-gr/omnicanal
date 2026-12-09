"use client"

import {
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Guitar,
  Landmark,
  ListChecks,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { buildDemoPrompt } from "@/lib/prospeccion/demo-prompt"
import {
  ARTIST_DISCIPLINES_FILTER,
  ARTIST_IMPORTANCE_FILTER,
  ENTITY_CATEGORIES_FILTER,
  PROSPECT_STATES,
  PROSPECT_STATE_LABELS,
  renderActivityMessageTemplate,
  type ProspectActivityTypeRecord,
  type ProspectCalculo,
  type ProspectCard,
  type ProspectDetail,
  type ProspectDiagnostic,
  type ProspectLeadRecord,
  type ProspectMeeting,
  type ProspectMode,
  type ProspectPrecioIA,
  type ProspectPreferences,
  type ProspectState,
} from "@/lib/prospeccion/types"

async function callProspeccionApi<T>(action: string, payload?: unknown): Promise<T> {
  const res = await fetch("/api/prospeccion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  })
  const json = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) {
    throw new Error(json?.error || `Error en la operación (${res.status}).`)
  }
  return json
}

const PR_TOUR_CITIES = ["San Juan", "Ponce", "Mayagüez", "Caguas", "Bayamón", "Arecibo", "Carolina"] as const
const MUSIC_VENUE_PRESETS = [
  "Teatro",
  "Sala de conciertos",
  "Centro de bellas artes",
  "Auditorio",
  "Club de música en vivo",
  "Tablao flamenco",
] as const

type SubView = "buscador" | "seguimiento" | "tipos" | "preferencias"
type FichaTab = "investigar" | "contactar" | "demo" | "propuesta"

const PREP_ITEMS: readonly [string, string][] = [
  ["demo", "La demo con su nombre, sus servicios y su horario"],
  ["movil", "Su móvil en el número de prueba para que pruebe el asistente"],
  ["preguntas", "Las preguntas para hacerle antes de enseñar nada"],
  ["cuenta", "La cuenta de lo que pierde al mes"],
  ["propuesta", "La propuesta en PDF lista por si la pide"],
]

const DEFAULT_CALC: ProspectCalculo = {
  mensajes: 15,
  perdidos: 20,
  reservan: 40,
  valor: 60,
}

export function ProspectingAssistant() {
  const router = useRouter()
  const [subView, setSubView] = useState<SubView>("buscador")
  const [mode, setMode] = useState<ProspectMode>("salas")
  const [isPending, startTransition] = useTransition()
  const [isDetailLoading, setIsDetailLoading] = useState(false)
  const [isDiagnosticLoading, setIsDiagnosticLoading] = useState(false)
  const [isMeetingLoading, setIsMeetingLoading] = useState(false)
  const [isPriceLoading, setIsPriceLoading] = useState(false)
  const [isSavingLead, setIsSavingLead] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)

  // Filtros Salas
  const [salaTipo, setSalaTipo] = useState("tablao flamenco")
  const [salaCiudad, setSalaCiudad] = useState("Madrid")
  const [salaPais, setSalaPais] = useState("España")

  // Filtros Artistas
  const [artDisciplina, setArtDisciplina] = useState<string>("Todos")
  const [artResidencia, setArtResidencia] = useState("")
  const [artImportancia, setArtImportancia] = useState<string>("Todas")
  const [artPalos, setArtPalos] = useState("")
  const [artConsulta, setArtConsulta] = useState("")

  // Filtros Entidades
  const [entCategoria, setEntCategoria] = useState<string>("Todas")
  const [entAmbito, setEntAmbito] = useState("")
  const [entTematica, setEntTematica] = useState("flamenco, copla, saetas")
  const [entConsulta, setEntConsulta] = useState("")

  // Resultados, lista de seguimiento y preferencias
  const [results, setResults] = useState<ProspectCard[]>([])
  const [nextToken, setNextToken] = useState<string | null>(null)
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({})
  const [leads, setLeads] = useState<ProspectLeadRecord[]>([])
  const [stateFilter, setStateFilter] = useState<string>("todos")
  const [activityFilter, setActivityFilter] = useState<string>("todos")
  const [activityTypes, setActivityTypes] = useState<ProspectActivityTypeRecord[]>([])
  const [selectedActivityId, setSelectedActivityId] = useState<string>("")
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null)
  const [actNombre, setActNombre] = useState("")
  const [actDescripcion, setActDescripcion] = useState("")
  const [actTiposNegocio, setActTiposNegocio] = useState("")
  const [actPais, setActPais] = useState("España")
  const [actCiudades, setActCiudades] = useState("")
  const [actEnfoqueIa, setActEnfoqueIa] = useState("")
  const [actPromptIa, setActPromptIa] = useState("")
  const [actMensajeBase, setActMensajeBase] = useState("")
  const [actContactoFirma, setActContactoFirma] = useState("")
  const [prefs, setPrefs] = useState<ProspectPreferences>({
    moneda: "€",
    implantacion: 900,
    cuota: 150,
    incluye: "",
    contacto: "",
    impuestos: "IVA no incluido.",
  })

  // Ficha modal (4 pestañas)
  const [selectedDetail, setSelectedDetail] = useState<ProspectDetail | null>(null)
  const [fichaTab, setFichaTab] = useState<FichaTab>("investigar")
  const [diagnostic, setDiagnostic] = useState<ProspectDiagnostic | null>(null)
  const [meeting, setMeeting] = useState<ProspectMeeting | null>(null)
  const [waDraft, setWaDraft] = useState("")
  const [emailSubjectDraft, setEmailSubjectDraft] = useState("")
  const [emailBodyDraft, setEmailBodyDraft] = useState("")
  const [estadoDraft, setEstadoDraft] = useState<ProspectState>("pendiente")
  const [proximoPasoDraft, setProximoPasoDraft] = useState("")
  const [notasDraft, setNotasDraft] = useState("")
  const [calculoDraft, setCalculoDraft] = useState<ProspectCalculo>(DEFAULT_CALC)
  const [prepDraft, setPrepDraft] = useState<Record<string, boolean>>({})
  const [implantacionDraft, setImplantacionDraft] = useState(900)
  const [cuotaDraft, setCuotaDraft] = useState(150)
  const [precioIaDraft, setPrecioIaDraft] = useState<ProspectPrecioIA | null>(null)

  const refreshLeadsAndPrefs = async () => {
    try {
      const [loadedLeads, loadedPrefs, loadedTypes] = await Promise.all([
        callProspeccionApi<ProspectLeadRecord[]>("list_leads"),
        callProspeccionApi<ProspectPreferences>("get_prefs"),
        callProspeccionApi<ProspectActivityTypeRecord[]>("list_activity_types"),
      ])
      setLeads(loadedLeads)
      setPrefs(loadedPrefs)
      setActivityTypes(loadedTypes)
      if (!selectedActivityId && loadedTypes.length > 0) {
        const def = loadedTypes.find((t) => t.esFlamenco) ?? loadedTypes[0]
        setSelectedActivityId(def.id)
      }
    } catch {
      // ignore on initial mount if unauthenticated
    }
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([
      callProspeccionApi<ProspectLeadRecord[]>("list_leads"),
      callProspeccionApi<ProspectPreferences>("get_prefs"),
      callProspeccionApi<ProspectActivityTypeRecord[]>("list_activity_types"),
    ])
      .then(([loadedLeads, loadedPrefs, loadedTypes]) => {
        if (cancelled) return
        setLeads(loadedLeads)
        setPrefs(loadedPrefs)
        setActivityTypes(loadedTypes)
        const def = loadedTypes.find((t) => t.esFlamenco) ?? loadedTypes[0]
        if (def) setSelectedActivityId((prev) => prev || def.id)
      })
      .catch(() => {
        // ignore on initial mount
      })
    return () => {
      cancelled = true
    }
  }, [])

  const hydrateModalFromDetail = (detail: ProspectDetail) => {
    setSelectedDetail(detail)
    setFichaTab("investigar")
    setDiagnostic(detail.diagnostico ?? null)
    setMeeting(detail.reunion ?? null)
    const matchedAct = activityTypes.find(
      (t) =>
        (detail.activityTypeId && t.id === detail.activityTypeId) ||
        (detail.activityTypeName && t.nombre === detail.activityTypeName),
    )
    const fallbackMsg = matchedAct?.mensajeBase
      ? renderActivityMessageTemplate(matchedAct.mensajeBase, detail)
      : ""
    setWaDraft(detail.diagnostico?.whatsapp || fallbackMsg)
    setEmailSubjectDraft(detail.diagnostico?.correo?.asunto ?? "")
    setEmailBodyDraft(detail.diagnostico?.correo?.cuerpo || fallbackMsg)
    setEstadoDraft(detail.estado ?? "pendiente")
    setProximoPasoDraft(detail.proximoPaso ?? "")
    setNotasDraft(detail.notas ?? "")
    setCalculoDraft(detail.calculo ?? DEFAULT_CALC)
    setPrepDraft(detail.preparacion ?? {})
    setPrecioIaDraft(detail.precioIA ?? null)
    setImplantacionDraft(
      detail.precios?.implantacion ?? detail.precioIA?.implantacion ?? prefs.implantacion,
    )
    setCuotaDraft(detail.precios?.cuota ?? detail.precioIA?.cuota ?? prefs.cuota)
  }

  const handleModeChange = (nextMode: ProspectMode) => {
    setMode(nextMode)
    setResults([])
    setNextToken(null)
  }

  const handleSearch = (loadMoreToken?: string) => {
    startTransition(async () => {
      try {
        if (mode === "salas") {
          const res = await callProspeccionApi<{ negocios: ProspectCard[]; siguiente: string | null }>(
            "search_places",
            {
              tipo: salaTipo,
              ciudad: salaCiudad,
              pais: salaPais,
              token: loadMoreToken,
            },
          )
          const enriched = res.negocios.map((n) => ({
            ...n,
            ...(selectedActivity
              ? { activityTypeId: selectedActivity.id, activityTypeName: selectedActivity.nombre }
              : {}),
          }))
          setResults((prev) => (loadMoreToken ? [...prev, ...enriched] : enriched))
          setNextToken(res.siguiente)
          if (!loadMoreToken && enriched.length === 0) {
            toast.info("No se encontraron establecimientos con esos criterios.")
          }
          return
        }

        if (mode === "artistas") {
          const res = await callProspeccionApi<{ negocios: ProspectCard[]; siguiente: null }>("search_artists", {
            disciplina: artDisciplina,
            residencia: artResidencia,
            importancia: artImportancia,
            palos: artPalos,
            consulta: artConsulta,
            activityTypeId: selectedActivityId || undefined,
          })
          setResults(res.negocios)
          setNextToken(null)
          if (res.negocios.length === 0) toast.info("No se encontraron resultados con esos filtros.")
          return
        }

        const res = await callProspeccionApi<{ negocios: ProspectCard[]; siguiente: null }>("search_entities", {
          categoria: entCategoria,
          ambito: entAmbito,
          tematica: entTematica,
          consulta: entConsulta,
          activityTypeId: selectedActivityId || undefined,
        })
        setResults(res.negocios)
        setNextToken(null)
        if (res.negocios.length === 0) toast.info("No se encontraron entidades con esos filtros.")
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al buscar clientes.")
      }
    })
  }

  const handleInspect = async (card: ProspectCard) => {
    setIsDetailLoading(true)
    try {
      const detail = await callProspeccionApi<ProspectDetail>("inspect", card)
      const saved = await callProspeccionApi<ProspectLeadRecord>("upsert_lead", detail)
      hydrateModalFromDetail({ ...detail, ...saved.ficha, leadId: saved.id })
      await refreshLeadsAndPrefs()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo analizar la ficha.")
    } finally {
      setIsDetailLoading(false)
    }
  }

  const handleOpenSavedLead = (lead: ProspectLeadRecord) => {
    hydrateModalFromDetail({
      ...lead.ficha,
      leadId: lead.id,
      estado: lead.estado,
      proximoPaso: lead.proximoPaso,
      notas: lead.notas,
    })
  }

  const persistLeadPatch = async (
    patch: Record<string, unknown>,
    successMsg?: string,
  ): Promise<ProspectLeadRecord | null> => {
    if (!selectedDetail) return null
    setIsSavingLead(true)
    try {
      const updated = await callProspeccionApi<ProspectLeadRecord>("update_lead", {
        externalId: selectedDetail.id,
        fichaBase: selectedDetail as unknown as Record<string, unknown>,
        ...patch,
      })
      setSelectedDetail((prev) =>
        prev
          ? {
              ...prev,
              ...updated.ficha,
              leadId: updated.id,
              estado: updated.estado,
              proximoPaso: updated.proximoPaso,
              notas: updated.notas,
            }
          : null,
      )
      await refreshLeadsAndPrefs()
      if (successMsg) toast.success(successMsg)
      return updated
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el seguimiento.")
      return null
    } finally {
      setIsSavingLead(false)
    }
  }

  const handleGenerateDiagnostic = async () => {
    if (!selectedDetail) return
    setIsDiagnosticLoading(true)
    try {
      const diag = await callProspeccionApi<ProspectDiagnostic>("diagnostic", { detail: selectedDetail })
      setDiagnostic(diag)
      setWaDraft(diag.whatsapp)
      setEmailSubjectDraft(diag.correo.asunto)
      setEmailBodyDraft(diag.correo.cuerpo)
      await persistLeadPatch({ diagnostico: diag as unknown as Record<string, unknown> })
      toast.success("Diagnóstico y mensajes generados y guardados.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo generar el diagnóstico IA.")
    } finally {
      setIsDiagnosticLoading(false)
    }
  }

  const handleGenerateMeeting = async () => {
    if (!selectedDetail) return
    setIsMeetingLoading(true)
    try {
      const res = await callProspeccionApi<ProspectMeeting>("meeting", { detail: selectedDetail })
      setMeeting(res)
      await persistLeadPatch({ reunion: res as unknown as Record<string, unknown> })
      toast.success("Guion de reunión generado y guardado.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo generar el guion de reunión.")
    } finally {
      setIsMeetingLoading(false)
    }
  }

  const handleGeneratePrice = async () => {
    if (!selectedDetail) return
    setIsPriceLoading(true)
    try {
      const res = await callProspeccionApi<ProspectPrecioIA>("price", {
        detail: selectedDetail,
        calculo: calculoDraft,
        moneda: prefs.moneda,
      })
      setPrecioIaDraft(res)
      setImplantacionDraft(res.implantacion)
      setCuotaDraft(res.cuota)
      await persistLeadPatch({
        calculo: calculoDraft,
        precioIA: res as unknown as Record<string, unknown>,
        precios: { implantacion: res.implantacion, cuota: res.cuota },
      })
      toast.success("Precio recomendado calculado y guardado.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo calcular el precio recomendado.")
    } finally {
      setIsPriceLoading(false)
    }
  }

  const handleCreateProposal = async () => {
    if (!selectedDetail) return
    const saved = await persistLeadPatch({
      calculo: calculoDraft,
      precios: { implantacion: implantacionDraft, cuota: cuotaDraft },
      estado: estadoDraft === "pendiente" ? "propuesta" : estadoDraft,
    })
    if (saved) {
      window.open(`/promocion/propuesta/${encodeURIComponent(saved.id)}`, "_blank", "noopener,noreferrer")
    }
  }

  const handleSaveToCrm = async (item: ProspectCard | ProspectDetail) => {
    setSavingId(item.id)
    try {
      const analisisWeb = "analisisWeb" in item ? item.analisisWeb : undefined
      const correo =
        item.correo ||
        (analisisWeb?.correos && analisisWeb.correos.length > 0 ? analisisWeb.correos[0] : "")
      const telefono =
        item.telefono ||
        item.telefonoInternacional ||
        (analisisWeb?.telefonos && analisisWeb.telefonos.length > 0 ? analisisWeb.telefonos[0] : "")

      const res = await callProspeccionApi<{
        alreadyExisted: boolean
        entityType: "artist" | "venue"
        id: string
        name: string
      }>("save_crm", {
        mode: item.mode,
        nombre: item.nombre,
        tipo: item.tipo,
        direccion: item.direccion,
        pais: item.mode === "salas" ? salaPais : "",
        residencia: item.residencia || "",
        ubicacion: item.ubicacion || "",
        palos: item.palos || [],
        representante: item.representante || "",
        agencia: item.agencia || "",
        organismo: item.organismo || "",
        subvencionesActividad: item.subvencionesActividad || "",
        responsable: item.responsable || "",
        web: item.web || "",
        correo,
        telefono,
        redesInstagram: analisisWeb?.redes?.instagram || "",
        redesFacebook: analisisWeb?.redes?.facebook || "",
        resumen: item.resumen || "",
      })

      setSavedIds((prev) => ({ ...prev, [item.id]: true }))
      if (res.alreadyExisted) {
        toast.info(`«${res.name}» ya existía en el CRM.`)
      } else {
        toast.success(
          res.entityType === "artist"
            ? `Intérprete «${res.name}» guardado en Promoción y Contactos.`
            : `Sala/Entidad «${res.name}» guardada en Promoción y Contactos.`,
        )
        router.refresh()
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar en el CRM.")
    } finally {
      setSavingId(null)
    }
  }

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const saved = await callProspeccionApi<ProspectPreferences>("save_prefs", prefs)
      setPrefs(saved)
      toast.success("Preferencias de propuesta guardadas.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar preferencias.")
    }
  }

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} copiado al portapapeles.`)
    } catch {
      toast.error("No se pudo copiar automáticamente.")
    }
  }

  const monthlyLoss = Math.round(
    calculoDraft.mensajes *
      30 *
      (calculoDraft.perdidos / 100) *
      (calculoDraft.reservan / 100) *
      calculoDraft.valor,
  )

  const selectedActivity =
    activityTypes.find((t) => t.id === selectedActivityId) ??
    activityTypes.find((t) => t.esFlamenco) ??
    null
  const isFlamencoSelected = selectedActivity ? selectedActivity.esFlamenco : true

  const activePlacePresets =
    selectedActivity && selectedActivity.tiposNegocio.length > 0
      ? selectedActivity.tiposNegocio
      : [...MUSIC_VENUE_PRESETS]
  const activeCityPresets =
    selectedActivity && selectedActivity.ciudadesSugeridas.length > 0
      ? selectedActivity.ciudadesSugeridas
      : [...PR_TOUR_CITIES]

  const handleSelectActivity = (actId: string) => {
    setSelectedActivityId(actId)
    const found = activityTypes.find((t) => t.id === actId)
    if (!found) return
    if (found.tiposNegocio.length > 0) {
      setSalaTipo(found.tiposNegocio[0] ?? "")
    }
    if (found.paisPorDefecto) {
      setSalaPais(found.paisPorDefecto)
    }
    if (found.ciudadesSugeridas.length > 0 && !found.esFlamenco) {
      setSalaCiudad(found.ciudadesSugeridas[0] ?? "Madrid")
    }
    if (!found.esFlamenco) {
      setEntTematica(found.nombre)
    } else {
      setEntTematica("flamenco, copla, saetas")
    }
  }

  const handleSaveActivityType = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload = {
      ...(editingActivityId ? { id: editingActivityId } : {}),
      nombre: actNombre,
      descripcion: actDescripcion,
      tiposNegocio: actTiposNegocio
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      paisPorDefecto: actPais || "España",
      ciudadesSugeridas: actCiudades
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      enfoqueIa: actEnfoqueIa,
      promptIa: actPromptIa,
      mensajeBase: actMensajeBase,
      contactoFirma: actContactoFirma,
    }
    try {
      if (editingActivityId) {
        await callProspeccionApi("update_activity_type", payload)
        toast.success("Tipo de actividad actualizado.")
      } else {
        await callProspeccionApi("create_activity_type", payload)
        toast.success("Tipo de actividad creado.")
      }
      setEditingActivityId(null)
      setActNombre("")
      setActDescripcion("")
      setActTiposNegocio("")
      setActPais("España")
      setActCiudades("")
      setActEnfoqueIa("")
      setActPromptIa("")
      setActMensajeBase("")
      setActContactoFirma("")
      await refreshLeadsAndPrefs()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el tipo de actividad.")
    }
  }

  const filteredLeads = leads.filter((l) => {
    const matchState = stateFilter === "todos" || l.estado === stateFilter
    const matchAct =
      activityFilter === "todos" ||
      (l.ficha.activityTypeName || "Flamenco y Música en vivo") === activityFilter
    return matchState && matchAct
  })

  const phoneForWa = (selectedDetail?.telefono || selectedDetail?.analisisWeb?.telefonos?.[0] || "").replace(
    /[^\d]/g,
    "",
  )
  const mailTarget = selectedDetail?.correo || selectedDetail?.analisisWeb?.correos?.[0] || ""

  return (
    <div className="space-y-6">
      {/* Cabecera + Sub-vistas */}
      <div className="rounded-xl border bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge className="bg-amber-800 text-white">g · Asistente de Buscar Clientes</Badge>
            <h3 className="mt-1.5 text-base font-bold text-stone-900">
              Prospección, Seguimiento, Demo y Propuestas
            </h3>
            <p className="text-xs text-stone-600">
              Busca salas, artistas o instituciones, analiza su web, prepara la demo y genera propuestas listas para PDF.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={subView === "buscador" ? "default" : "outline"}
              onClick={() => setSubView("buscador")}
              className={subView === "buscador" ? "bg-amber-800 text-white hover:bg-amber-900" : ""}
            >
              <Search className="mr-1.5 size-3.5" /> Buscador
            </Button>
            <Button
              type="button"
              size="sm"
              variant={subView === "seguimiento" ? "default" : "outline"}
              onClick={() => {
                setSubView("seguimiento")
                void refreshLeadsAndPrefs()
              }}
              className={subView === "seguimiento" ? "bg-amber-800 text-white hover:bg-amber-900" : ""}
            >
              <ListChecks className="mr-1.5 size-3.5" /> Lista de seguimiento ({leads.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={subView === "tipos" ? "default" : "outline"}
              onClick={() => {
                setSubView("tipos")
                void refreshLeadsAndPrefs()
              }}
              className={subView === "tipos" ? "bg-amber-800 text-white hover:bg-amber-900" : ""}
            >
              <Plus className="mr-1.5 size-3.5" /> Tipos / Actividades ({activityTypes.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={subView === "preferencias" ? "default" : "outline"}
              onClick={() => setSubView("preferencias")}
              className={subView === "preferencias" ? "bg-amber-800 text-white hover:bg-amber-900" : ""}
            >
              <Settings className="mr-1.5 size-3.5" /> Preferencias propuesta
            </Button>
          </div>
        </div>

        {/* SUB-VISTA 1: BUSCADOR */}
        {subView === "buscador" && (
          <>
            {activityTypes.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Label htmlFor="pros-activity-select" className="text-xs font-bold text-amber-950">
                    Actividad / Tipo:
                  </Label>
                  <select
                    id="pros-activity-select"
                    value={selectedActivity?.id ?? ""}
                    onChange={(e) => handleSelectActivity(e.target.value)}
                    className="h-8 rounded-md border border-amber-300 bg-white px-2.5 text-xs font-semibold text-stone-900"
                  >
                    {activityTypes
                      .filter((t) => t.activo)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nombre}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setSubView("tipos")}
                  className="text-[11px] font-semibold text-amber-900 hover:underline"
                >
                  Gestionar tipos / actividades →
                </button>
              </div>
            )}

            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleModeChange("salas")}
                className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  mode === "salas"
                    ? "border-amber-700 bg-amber-900 text-white"
                    : "border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100"
                }`}
              >
                <Building2 className="size-4 shrink-0" />
                <div>
                  <div>{isFlamencoSelected ? "Salas / Espacios (Maps)" : "Negocios / Locales (Maps)"}</div>
                  <div className="text-[11px] font-normal opacity-80">
                    {isFlamencoSelected ? "Tablaos, teatros, peñas, escuelas" : "Búsqueda por ciudad y país"}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleModeChange("artistas")}
                className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  mode === "artistas"
                    ? "border-amber-700 bg-amber-900 text-white"
                    : "border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100"
                }`}
              >
                <Guitar className="size-4 shrink-0" />
                <div>
                  <div>{isFlamencoSelected ? "Artistas Flamencos (Web)" : "Profesionales / Empresas (Web)"}</div>
                  <div className="text-[11px] font-normal opacity-80">
                    {isFlamencoSelected ? "Web oficial y representantes" : "Web oficial y responsables"}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleModeChange("entidades")}
                className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  mode === "entidades"
                    ? "border-amber-700 bg-amber-900 text-white"
                    : "border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100"
                }`}
              >
                <Landmark className="size-4 shrink-0" />
                <div>
                  <div>{isFlamencoSelected ? "Instituciones / Festivales" : "Entidades / Asociaciones"}</div>
                  <div className="text-[11px] font-normal opacity-80">
                    {isFlamencoSelected ? "Ayuntamientos, ateneos, festivales" : "Asociaciones, organismos y eventos"}
                  </div>
                </div>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSearch()
              }}
              className="mt-4 rounded-lg border border-stone-200 bg-stone-50/70 p-4"
            >
              {mode === "salas" && (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="pros-sala-tipo" className="text-xs">
                        Tipo de sala o espacio
                      </Label>
                      <Input
                        id="pros-sala-tipo"
                        value={salaTipo}
                        onChange={(e) => setSalaTipo(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="pros-sala-ciudad" className="text-xs">
                        Ciudad
                      </Label>
                      <Input
                        id="pros-sala-ciudad"
                        value={salaCiudad}
                        onChange={(e) => setSalaCiudad(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="pros-sala-pais" className="text-xs">
                        País
                      </Label>
                      <Input
                        id="pros-sala-pais"
                        value={salaPais}
                        onChange={(e) => setSalaPais(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-semibold text-stone-600">
                      {isFlamencoSelected ? "Recintos musicales:" : "Tipos sugeridos:"}
                    </span>
                    {activePlacePresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSalaTipo(preset)}
                        className={`rounded-full border px-2.5 py-0.5 transition ${
                          salaTipo === preset
                            ? "border-amber-700 bg-amber-100 font-semibold text-amber-950"
                            : "border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-semibold text-stone-600">
                      {isFlamencoSelected ? "Gira Puerto Rico:" : "Ciudades rápidas:"}
                    </span>
                    {activeCityPresets.map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          setSalaCiudad(city)
                          if (isFlamencoSelected) setSalaPais("Puerto Rico")
                          else if (selectedActivity?.paisPorDefecto) setSalaPais(selectedActivity.paisPorDefecto)
                        }}
                        className={`rounded-full border px-2.5 py-0.5 transition ${
                          salaCiudad === city
                            ? "border-amber-700 bg-amber-800 font-semibold text-white"
                            : "border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                        }`}
                      >
                        {isFlamencoSelected ? `${city} (PR)` : city}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mode === "artistas" && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="pros-art-disc" className="text-xs">
                      Disciplina
                    </Label>
                    <select
                      id="pros-art-disc"
                      value={artDisciplina}
                      onChange={(e) => setArtDisciplina(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                    >
                      {ARTIST_DISCIPLINES_FILTER.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pros-art-res" className="text-xs">
                      Lugar de residencia
                    </Label>
                    <Input
                      id="pros-art-res"
                      value={artResidencia}
                      onChange={(e) => setArtResidencia(e.target.value)}
                      placeholder="Ej. Sevilla, Jerez, Madrid..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pros-art-imp" className="text-xs">
                      Nivel / Trayectoria
                    </Label>
                    <select
                      id="pros-art-imp"
                      value={artImportancia}
                      onChange={(e) => setArtImportancia(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                    >
                      {ARTIST_IMPORTANCE_FILTER.map((imp) => (
                        <option key={imp} value={imp}>
                          {imp}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pros-art-palos" className="text-xs">
                      Palos destacados
                    </Label>
                    <Input
                      id="pros-art-palos"
                      value={artPalos}
                      onChange={(e) => setArtPalos(e.target.value)}
                      placeholder="Ej. Soleá, Seguiriya, Bulerías..."
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="pros-art-q" className="text-xs">
                      Criterio adicional
                    </Label>
                    <Input
                      id="pros-art-q"
                      value={artConsulta}
                      onChange={(e) => setArtConsulta(e.target.value)}
                      placeholder="Ej. gira 2026..."
                    />
                  </div>
                </div>
              )}

              {mode === "entidades" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="pros-ent-cat" className="text-xs">
                      Categoría
                    </Label>
                    <select
                      id="pros-ent-cat"
                      value={entCategoria}
                      onChange={(e) => setEntCategoria(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                    >
                      {ENTITY_CATEGORIES_FILTER.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pros-ent-amb" className="text-xs">
                      Ciudad, provincia o CC AA
                    </Label>
                    <Input
                      id="pros-ent-amb"
                      value={entAmbito}
                      onChange={(e) => setEntAmbito(e.target.value)}
                      placeholder="Ej. Andalucía, Madrid, Sevilla..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pros-ent-tem" className="text-xs">
                      Temática / Subvenciones
                    </Label>
                    <Input
                      id="pros-ent-tem"
                      value={entTematica}
                      onChange={(e) => setEntTematica(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pros-ent-q" className="text-xs">
                      Criterio adicional
                    </Label>
                    <Input
                      id="pros-ent-q"
                      value={entConsulta}
                      onChange={(e) => setEntConsulta(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-stone-500">
                  {mode === "salas"
                    ? "Usa Google Places API (New) en el servidor."
                    : "Usa OpenRouter con búsqueda web."}
                </p>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-amber-800 text-white hover:bg-amber-900"
                >
                  {isPending ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <Search className="mr-1.5 size-4" />
                  )}
                  Buscar clientes
                </Button>
              </div>
            </form>
          </>
        )}

        {/* SUB-VISTA 2: LISTA DE SEGUIMIENTO + EXCEL */}
        {subView === "seguimiento" && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor="pros-state-filter" className="text-xs">
                  Estado:
                </Label>
                <select
                  id="pros-state-filter"
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  className="h-8 rounded-md border border-input bg-white px-2.5 text-xs"
                >
                  <option value="todos">Todos ({leads.length})</option>
                  {PROSPECT_STATES.map((st) => (
                    <option key={st} value={st}>
                      {PROSPECT_STATE_LABELS[st]}
                    </option>
                  ))}
                </select>
                <Label htmlFor="pros-act-filter" className="ml-2 text-xs">
                  Actividad:
                </Label>
                <select
                  id="pros-act-filter"
                  value={activityFilter}
                  onChange={(e) => setActivityFilter(e.target.value)}
                  className="h-8 rounded-md border border-input bg-white px-2.5 text-xs"
                >
                  <option value="todos">Todas</option>
                  {activityTypes.map((t) => (
                    <option key={t.id} value={t.nombre}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <a href="/api/prospeccion/excel" download>
                <Button type="button" size="sm" variant="outline" className="gap-1.5 text-xs">
                  <Download className="size-3.5" /> Exportar a Excel (.xlsx)
                </Button>
              </a>
            </div>

            {filteredLeads.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-xs text-stone-500">
                No hay prospectos guardados en seguimiento todavía. Abre la ficha de cualquier resultado para iniciar su seguimiento.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-stone-50/70 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-stone-900">{lead.nombre}</span>
                        <Badge variant="outline" className="text-[11px]">
                          {lead.mode}
                        </Badge>
                        <Badge className="bg-amber-800 text-[11px] text-white">
                          {PROSPECT_STATE_LABELS[lead.estado] || lead.estado}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-stone-600">
                        {lead.tipo} {lead.direccion ? `· ${lead.direccion}` : ""}
                      </p>
                      {lead.proximoPaso && (
                        <p className="mt-0.5 text-xs text-amber-900">
                          Próximo paso: {lead.proximoPaso}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenSavedLead(lead)}
                        className="text-xs"
                      >
                        Abrir ficha (4 pasos)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await callProspeccionApi("delete_lead", { id: lead.id })
                          await refreshLeadsAndPrefs()
                          toast.success("Eliminado de seguimiento.")
                        }}
                        className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUB-VISTA 3: MANTENIMIENTO DE TIPOS / ACTIVIDADES */}
        {subView === "tipos" && (
          <div className="mt-4 space-y-4">
            <form onSubmit={handleSaveActivityType} className="space-y-3 rounded-lg border bg-stone-50/70 p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase text-stone-700">
                  {editingActivityId ? "Editar tipo / actividad" : "Añadir nuevo tipo / actividad"}
                </h4>
                {editingActivityId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingActivityId(null)
                      setActNombre("")
                      setActDescripcion("")
                      setActTiposNegocio("")
                      setActPais("España")
                      setActCiudades("")
                      setActEnfoqueIa("")
                      setActPromptIa("")
                      setActMensajeBase("")
                      setActContactoFirma("")
                    }}
                    className="text-xs"
                  >
                    Cancelar edición
                  </Button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="act-nombre" className="text-xs">
                    Nombre de la actividad
                  </Label>
                  <Input
                    id="act-nombre"
                    value={actNombre}
                    onChange={(e) => setActNombre(e.target.value)}
                    placeholder="Ej. Clínicas dentales, Restaurantes, Hoteles..."
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="act-pais" className="text-xs">
                    País por defecto
                  </Label>
                  <Input
                    id="act-pais"
                    value={actPais}
                    onChange={(e) => setActPais(e.target.value)}
                    placeholder="España, Puerto Rico..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="act-tipos" className="text-xs">
                    Tipos de negocio sugeridos (separados por coma)
                  </Label>
                  <Input
                    id="act-tipos"
                    value={actTiposNegocio}
                    onChange={(e) => setActTiposNegocio(e.target.value)}
                    placeholder="Ej. Clínica dental, Ortodoncia, Estética dental"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="act-ciudades" className="text-xs">
                    Ciudades rápidas (separadas por coma)
                  </Label>
                  <Input
                    id="act-ciudades"
                    value={actCiudades}
                    onChange={(e) => setActCiudades(e.target.value)}
                    placeholder="Ej. Madrid, Barcelona, Valencia"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="act-enfoque" className="text-xs">
                    Descripción / Enfoque de búsqueda (opcional)
                  </Label>
                  <Input
                    id="act-enfoque"
                    value={actEnfoqueIa}
                    onChange={(e) => setActEnfoqueIa(e.target.value)}
                    placeholder="Ej. Centros con clases diarias y reservas por WhatsApp."
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="act-prompt-ia" className="text-xs">
                    Prompt / Instrucciones para la IA de este tipo (qué ofreces y cómo hablarles)
                  </Label>
                  <Textarea
                    id="act-prompt-ia"
                    rows={3}
                    value={actPromptIa}
                    onChange={(e) => setActPromptIa(e.target.value)}
                    placeholder="Ej. Ofrecemos un asistente de IA que responde dudas sobre clases y horarios por WhatsApp y web, agenda pruebas y envía recordatorios..."
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="act-mensaje-base" className="text-xs">
                    Mensaje base para el cliente (opcional; puedes usar {"{nombre}"} y {"{ciudad}"})
                  </Label>
                  <Textarea
                    id="act-mensaje-base"
                    rows={2}
                    value={actMensajeBase}
                    onChange={(e) => setActMensajeBase(e.target.value)}
                    placeholder="Ej. Hola equipo de {nombre}, os escribimos desde ReagrupamientoAI..."
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="act-contacto-firma" className="text-xs">
                    Contacto / Firma para mensajes y propuestas PDF de este tipo
                  </Label>
                  <Input
                    id="act-contacto-firma"
                    value={actContactoFirma}
                    onChange={(e) => setActContactoFirma(e.target.value)}
                    placeholder="Ej. reagrupamientoAI@reagrupamientoAI.com · reagrupamientoAI.com"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="sm" className="bg-amber-800 text-white hover:bg-amber-900 text-xs">
                  {editingActivityId ? "Guardar cambios" : "Añadir tipo / actividad"}
                </Button>
              </div>
            </form>

            <div className="space-y-2">
              {activityTypes.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-stone-900">{t.nombre}</span>
                      {t.esFlamenco && (
                        <Badge className="bg-amber-800 text-[11px] text-white">Base Flamenco (protegido)</Badge>
                      )}
                      <Badge variant="outline" className="text-[11px]">
                        {t.paisPorDefecto}
                      </Badge>
                    </div>
                    {t.tiposNegocio.length > 0 && (
                      <p className="mt-1 text-xs text-stone-600">
                        <strong>Tipos:</strong> {t.tiposNegocio.join(", ")}
                      </p>
                    )}
                    {t.ciudadesSugeridas.length > 0 && (
                      <p className="text-xs text-stone-500">
                        <strong>Ciudades:</strong> {t.ciudadesSugeridas.join(", ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        handleSelectActivity(t.id)
                        setSubView("buscador")
                      }}
                      className="text-xs"
                    >
                      Buscar con este tipo
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingActivityId(t.id)
                        setActNombre(t.nombre)
                        setActDescripcion(t.descripcion)
                        setActTiposNegocio(t.tiposNegocio.join(", "))
                        setActPais(t.paisPorDefecto)
                        setActCiudades(t.ciudadesSugeridas.join(", "))
                        setActEnfoqueIa(t.enfoqueIa)
                        setActPromptIa(t.promptIa || "")
                        setActMensajeBase(t.mensajeBase || "")
                        setActContactoFirma(t.contactoFirma || "")
                      }}
                      className="text-xs"
                    >
                      Editar
                    </Button>
                    {!t.esFlamenco && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          try {
                            await callProspeccionApi("delete_activity_type", { id: t.id })
                            toast.success("Tipo eliminado.")
                            await refreshLeadsAndPrefs()
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "No se pudo eliminar.")
                          }
                        }}
                        className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUB-VISTA 4: PREFERENCIAS DE PROPUESTA */}
        {subView === "preferencias" && (
          <form onSubmit={handleSavePrefs} className="mt-4 space-y-4 rounded-lg border bg-stone-50/70 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="pref-moneda" className="text-xs">
                  Moneda
                </Label>
                <select
                  id="pref-moneda"
                  value={prefs.moneda}
                  onChange={(e) => setPrefs((p) => ({ ...p, moneda: e.target.value as "€" | "$" }))}
                  className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                >
                  <option value="€">Euro (€)</option>
                  <option value="$">Dólar ($)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="pref-impl" className="text-xs">
                  Implantación base
                </Label>
                <Input
                  id="pref-impl"
                  type="number"
                  value={prefs.implantacion}
                  onChange={(e) => setPrefs((p) => ({ ...p, implantacion: Number(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pref-cuota" className="text-xs">
                  Cuota mensual base
                </Label>
                <Input
                  id="pref-cuota"
                  type="number"
                  value={prefs.cuota}
                  onChange={(e) => setPrefs((p) => ({ ...p, cuota: Number(e.target.value) || 0 }))}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="pref-incluye" className="text-xs">
                Qué incluye la propuesta (una línea por punto)
              </Label>
              <Textarea
                id="pref-incluye"
                rows={4}
                value={prefs.incluye}
                onChange={(e) => setPrefs((p) => ({ ...p, incluye: e.target.value }))}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="pref-contacto" className="text-xs">
                  Tus datos de contacto en la propuesta
                </Label>
                <Input
                  id="pref-contacto"
                  value={prefs.contacto}
                  onChange={(e) => setPrefs((p) => ({ ...p, contacto: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pref-imp" className="text-xs">
                  Nota de impuestos
                </Label>
                <Input
                  id="pref-imp"
                  value={prefs.impuestos}
                  onChange={(e) => setPrefs((p) => ({ ...p, impuestos: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" className="bg-amber-800 text-white hover:bg-amber-900 text-xs">
                Guardar preferencias
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* RESULTADOS DE BÚSQUEDA */}
      {subView === "buscador" && results.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-stone-900">Resultados encontrados ({results.length})</h4>

          <div className="grid gap-3 md:grid-cols-2">
            {results.map((item) => {
              const isSaved = Boolean(savedIds[item.id])
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border bg-white p-4 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h5 className="text-sm font-bold text-stone-900">{item.nombre}</h5>
                        <p className="text-xs text-stone-600">{item.tipo || "Prospecto"}</p>
                      </div>
                      {item.valoracion !== null && (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <Star className="size-3 fill-amber-500 text-amber-500" />
                          {item.valoracion} ({item.resenas})
                        </Badge>
                      )}
                      {item.importancia && (
                        <Badge variant="outline" className="text-xs">
                          {item.importancia}
                        </Badge>
                      )}
                    </div>

                    {item.direccion && (
                      <p className="flex items-start gap-1.5 text-xs text-stone-600">
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-stone-400" />
                        <span>{item.direccion}</span>
                      </p>
                    )}

                    {(item.representante || item.responsable) && (
                      <p className="flex items-center gap-1.5 text-xs text-stone-700">
                        <UserCheck className="size-3.5 shrink-0 text-amber-700" />
                        <span>
                          {item.representante ? `Rep.: ${item.representante}` : `Resp.: ${item.responsable}`}
                        </span>
                      </p>
                    )}

                    {item.palos && item.palos.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.palos.slice(0, 5).map((palo) => (
                          <Badge key={palo} variant="secondary" className="text-[11px]">
                            {palo}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {item.resumen && <p className="line-clamp-2 text-xs text-stone-600">{item.resumen}</p>}

                    <div className="flex flex-wrap gap-3 pt-1 text-xs text-stone-600">
                      {item.telefono && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="size-3" /> {item.telefono}
                        </span>
                      )}
                      {item.correo && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="size-3" /> {item.correo}
                        </span>
                      )}
                      {item.web && (
                        <a
                          href={item.web}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-amber-800 hover:underline"
                        >
                          <Globe className="size-3" /> Web <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isDetailLoading}
                      onClick={() => handleInspect(item)}
                      className="text-xs"
                    >
                      {isDetailLoading ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Search className="mr-1.5 size-3.5" />
                      )}
                      Abrir ficha (4 pasos)
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      disabled={savingId === item.id || isSaved}
                      onClick={() => handleSaveToCrm(item)}
                      className={
                        isSaved
                          ? "bg-emerald-700 text-xs text-white hover:bg-emerald-700"
                          : "bg-amber-800 text-xs text-white hover:bg-amber-900"
                      }
                    >
                      {savingId === item.id ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : isSaved ? (
                        <CheckCircle2 className="mr-1.5 size-3.5" />
                      ) : (
                        <Plus className="mr-1.5 size-3.5" />
                      )}
                      {isSaved ? "Guardado en CRM" : "Guardar en CRM"}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          {mode === "salas" && nextToken && (
            <div className="flex justify-center pt-2">
              <Button type="button" variant="outline" disabled={isPending} onClick={() => handleSearch(nextToken)}>
                {isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                Cargar más salas
              </Button>
            </div>
          )}
        </div>
      )}

      {/* MODAL DE FICHA CON LAS 4 PESTAÑAS */}
      <Dialog open={Boolean(selectedDetail)} onOpenChange={(open) => !open && setSelectedDetail(null)}>
        <DialogContent className="max-h-[92vh] w-[95vw] max-w-4xl overflow-y-auto sm:max-w-4xl">
          {selectedDetail && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle>{selectedDetail.nombre}</DialogTitle>
                  <Badge
                    className={
                      selectedDetail.puntuacion.nivel === "alta"
                        ? "bg-emerald-700 text-white"
                        : selectedDetail.puntuacion.nivel === "media"
                          ? "bg-amber-600 text-white"
                          : "bg-stone-600 text-white"
                    }
                  >
                    Oportunidad: {selectedDetail.puntuacion.total}/100 ({selectedDetail.puntuacion.nivel})
                  </Badge>
                  <Badge variant="outline">{PROSPECT_STATE_LABELS[estadoDraft]}</Badge>
                </div>
                <DialogDescription>
                  {selectedDetail.tipo} · {selectedDetail.direccion}
                </DialogDescription>
              </DialogHeader>

              {/* Navegación de 4 pasos */}
              <div className="grid grid-cols-2 gap-2 border-b pb-3 sm:grid-cols-4">
                {(
                  [
                    ["investigar", "1 · Investigar", Search],
                    ["contactar", "2 · Contactar", MessageSquare],
                    ["demo", "3 · Demo", ClipboardCheck],
                    ["propuesta", "4 · Propuesta", Calculator],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFichaTab(key)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                      fichaTab === key
                        ? "border-amber-700 bg-amber-900 text-white"
                        : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    <Icon className="size-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              {/* PASO 1: INVESTIGAR */}
              {fichaTab === "investigar" && (
                <div className="space-y-4 text-sm">
                  <div className="grid gap-3 rounded-lg border bg-stone-50 p-3.5 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold uppercase text-stone-500">
                        {selectedDetail.mode === "artistas"
                          ? "Representante / Agencia"
                          : selectedDetail.mode === "entidades"
                            ? "Responsable / Organismo"
                            : "Datos principales"}
                      </p>
                      <p className="mt-1 text-xs text-stone-800">
                        {selectedDetail.mode === "artistas" &&
                          ([selectedDetail.representante, selectedDetail.agencia].filter(Boolean).join(" · ") ||
                            "No detectado")}
                        {selectedDetail.mode === "entidades" &&
                          ([selectedDetail.responsable, selectedDetail.organismo].filter(Boolean).join(" · ") ||
                            "No detectado")}
                        {selectedDetail.mode === "salas" && (selectedDetail.telefono || "Ver web / Maps")}
                      </p>
                    </div>

                    <div className="space-y-1 text-xs text-stone-800">
                      <p className="text-xs font-semibold uppercase text-stone-500">Canales extraídos</p>
                      <p>
                        <strong>Teléfonos:</strong>{" "}
                        {[selectedDetail.telefono, ...selectedDetail.analisisWeb.telefonos]
                          .filter(Boolean)
                          .filter((v, i, arr) => arr.indexOf(v) === i)
                          .join(", ") || "No encontrados"}
                      </p>
                      <p>
                        <strong>Correos:</strong>{" "}
                        {[selectedDetail.correo, ...selectedDetail.analisisWeb.correos]
                          .filter(Boolean)
                          .filter((v, i, arr) => arr.indexOf(v) === i)
                          .join(", ") || "No encontrados"}
                      </p>
                      {selectedDetail.web && (
                        <p>
                          <strong>Web:</strong>{" "}
                          <a
                            href={selectedDetail.web}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-amber-800 hover:underline"
                          >
                            {selectedDetail.web}
                          </a>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border p-3.5">
                    <p className="text-xs font-semibold uppercase text-stone-500">Análisis de su web y señales</p>
                    {selectedDetail.analisisWeb.error ? (
                      <p className="mt-1 text-xs text-amber-800">{selectedDetail.analisisWeb.error}</p>
                    ) : (
                      <div className="mt-2 grid gap-2 text-xs text-stone-700 sm:grid-cols-2">
                        <p>Web accesible: {selectedDetail.analisisWeb.accesible ? "Sí" : "No"}</p>
                        <p>Chat en web: {selectedDetail.analisisWeb.chat || "No detectado"}</p>
                        <p>WhatsApp en web: {selectedDetail.analisisWeb.whatsapp ? "Sí" : "No detectado"}</p>
                        <p>Reservas online: {selectedDetail.analisisWeb.reservas || "No detectado"}</p>
                      </div>
                    )}
                    {selectedDetail.puntuacion.motivos.length > 0 && (
                      <ul className="mt-2.5 list-disc space-y-0.5 pl-4 text-xs text-stone-600">
                        {selectedDetail.puntuacion.motivos.map((m, idx) => (
                          <li key={idx}>
                            ({m.puntos >= 0 ? `+${m.puntos}` : m.puntos}) {m.texto}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-lg border p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase text-stone-500">Diagnóstico IA</p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isDiagnosticLoading}
                        onClick={handleGenerateDiagnostic}
                        className="text-xs"
                      >
                        {isDiagnosticLoading ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="mr-1.5 size-3.5" />
                        )}
                        {diagnostic ? "Volver a generar diagnóstico" : "Generar diagnóstico y mensajes IA"}
                      </Button>
                    </div>
                    {diagnostic && (
                      <div className="mt-3 space-y-2 text-xs text-stone-700">
                        <p className="font-medium text-stone-900">{diagnostic.resumen}</p>
                        {diagnostic.puntos.map((p, i) => (
                          <div key={i} className="rounded bg-stone-50 p-2">
                            <strong>{p.titulo}:</strong> {p.detalle}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PASO 2: CONTACTAR */}
              {fichaTab === "contactar" && (
                <div className="space-y-4 text-xs">
                  {/* Cliente misterioso */}
                  <div className="rounded-lg border bg-stone-50 p-3.5">
                    <p className="font-semibold uppercase text-stone-600">Prueba de cliente misterioso</p>
                    <p className="mt-1 text-stone-600">
                      {selectedDetail.misterioso?.enviado
                        ? `Enviado el ${new Date(selectedDetail.misterioso.enviado).toLocaleString("es-ES")}${
                            selectedDetail.misterioso.contestado
                              ? ` · Contestado el ${new Date(selectedDetail.misterioso.contestado).toLocaleString("es-ES")}`
                              : " · Pendiente de respuesta"
                          }`
                        : "Registra si les has escrito como cliente para medir cuánto tardan en responder."}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          persistLeadPatch(
                            {
                              misterioso: {
                                ...(selectedDetail.misterioso ?? {}),
                                enviado: new Date().toISOString(),
                              },
                              addHistory: { tipo: "misterioso", texto: "Enviada prueba de cliente misterioso" },
                            },
                            "Prueba de cliente misterioso registrada.",
                          )
                        }
                      >
                        Marcar enviado ahora
                      </Button>
                      {selectedDetail.misterioso?.enviado && !selectedDetail.misterioso?.contestado && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            persistLeadPatch(
                              {
                                misterioso: {
                                  ...(selectedDetail.misterioso ?? {}),
                                  contestado: new Date().toISOString(),
                                },
                                addHistory: { tipo: "misterioso", texto: "Respondieron a la prueba de cliente misterioso" },
                              },
                              "Respuesta registrada.",
                            )
                          }
                        >
                          Marcar contestado ahora
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Mensajes editables WhatsApp y Correo */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2 rounded-lg border p-3.5">
                      <Label htmlFor="msg-wa-draft" className="text-xs font-semibold">
                        Primer mensaje WhatsApp (editable)
                      </Label>
                      <Textarea
                        id="msg-wa-draft"
                        rows={5}
                        value={waDraft}
                        onChange={(e) => setWaDraft(e.target.value)}
                        placeholder="Genera el diagnóstico en Paso 1 o escribe aquí tu mensaje..."
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => copyText(waDraft, "Mensaje WhatsApp")}
                        >
                          <Copy className="mr-1 size-3" /> Copiar
                        </Button>
                        <a
                          href={`https://wa.me/${phoneForWa}?text=${encodeURIComponent(waDraft)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            void persistLeadPatch({
                              estado: estadoDraft === "pendiente" ? "contactado" : estadoDraft,
                              addHistory: { tipo: "whatsapp", texto: "Abierto primer contacto por WhatsApp" },
                            })
                          }}
                        >
                          <Button type="button" size="sm" className="bg-emerald-700 text-white hover:bg-emerald-800">
                            Abrir WhatsApp y registrar
                          </Button>
                        </a>
                      </div>
                    </div>

                    <div className="space-y-2 rounded-lg border p-3.5">
                      <Label htmlFor="msg-mail-subj" className="text-xs font-semibold">
                        Asunto del correo
                      </Label>
                      <Input
                        id="msg-mail-subj"
                        value={emailSubjectDraft}
                        onChange={(e) => setEmailSubjectDraft(e.target.value)}
                        placeholder="Asunto..."
                      />
                      <Label htmlFor="msg-mail-body" className="text-xs font-semibold">
                        Cuerpo del correo (editable)
                      </Label>
                      <Textarea
                        id="msg-mail-body"
                        rows={3}
                        value={emailBodyDraft}
                        onChange={(e) => setEmailBodyDraft(e.target.value)}
                        placeholder="Genera el diagnóstico o escribe aquí el correo..."
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            copyText(`Asunto: ${emailSubjectDraft}\n\n${emailBodyDraft}`, "Correo")
                          }
                        >
                          <Copy className="mr-1 size-3" /> Copiar
                        </Button>
                        <a
                          href={`mailto:${encodeURIComponent(mailTarget)}?subject=${encodeURIComponent(emailSubjectDraft)}&body=${encodeURIComponent(emailBodyDraft)}`}
                          onClick={() => {
                            void persistLeadPatch({
                              estado: estadoDraft === "pendiente" ? "contactado" : estadoDraft,
                              addHistory: { tipo: "correo", texto: "Abierto primer contacto por correo" },
                            })
                          }}
                        >
                          <Button type="button" size="sm" className="bg-blue-700 text-white hover:bg-blue-800">
                            Abrir Correo y registrar
                          </Button>
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Estado, próximo paso y notas */}
                  <div className="grid gap-3 rounded-lg border p-3.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="lead-estado" className="text-xs">
                        Estado del seguimiento
                      </Label>
                      <select
                        id="lead-estado"
                        value={estadoDraft}
                        onChange={(e) => setEstadoDraft(e.target.value as ProspectState)}
                        className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                      >
                        {PROSPECT_STATES.map((st) => (
                          <option key={st} value={st}>
                            {PROSPECT_STATE_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="lead-proximo" className="text-xs">
                        Próximo paso
                      </Label>
                      <Input
                        id="lead-proximo"
                        value={proximoPasoDraft}
                        onChange={(e) => setProximoPasoDraft(e.target.value)}
                        placeholder="Ej. Llamar el jueves a las 11:00..."
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="lead-notas" className="text-xs">
                        Notas internas
                      </Label>
                      <Textarea
                        id="lead-notas"
                        rows={2}
                        value={notasDraft}
                        onChange={(e) => setNotasDraft(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isSavingLead}
                        onClick={() =>
                          persistLeadPatch(
                            {
                              estado: estadoDraft,
                              proximoPaso: proximoPasoDraft,
                              notas: notasDraft,
                              addHistory: {
                                tipo: "seguimiento",
                                texto: `Estado: ${PROSPECT_STATE_LABELS[estadoDraft]}${proximoPasoDraft ? ` · ${proximoPasoDraft}` : ""}`,
                              },
                            },
                            "Seguimiento guardado.",
                          )
                        }
                        className="bg-amber-800 text-white hover:bg-amber-900"
                      >
                        Guardar seguimiento y notas
                      </Button>
                    </div>
                  </div>

                  {selectedDetail.historial && selectedDetail.historial.length > 0 && (
                    <div className="rounded-lg border p-3.5">
                      <p className="font-semibold uppercase text-stone-500">Historial</p>
                      <ul className="mt-2 space-y-1 text-stone-700">
                        {selectedDetail.historial.slice(0, 8).map((h, i) => (
                          <li key={i}>
                            <span className="text-stone-400">
                              {new Date(h.fecha).toLocaleString("es-ES")}
                            </span>{" "}
                            · <strong>{h.tipo}:</strong> {h.texto}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* PASO 3: DEMO Y REUNIÓN */}
              {fichaTab === "demo" && (
                <div className="space-y-4 text-xs">
                  <div className="rounded-lg border p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold uppercase text-stone-600">Prompt personalizado para la demo</p>
                        <p className="text-stone-500">
                          Cópialo para adaptar la demo con su nombre, servicios, horario y puntos clave.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          copyText(
                            buildDemoPrompt(selectedDetail, selectedActivity),
                            "Prompt de demo",
                          )
                        }
                      >
                        <Copy className="mr-1.5 size-3.5" /> Copiar prompt
                      </Button>
                    </div>
                    <Textarea
                      readOnly
                      rows={8}
                      value={buildDemoPrompt(selectedDetail, selectedActivity)}
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="rounded-lg border bg-stone-50 p-3.5">
                    <p className="font-semibold uppercase text-stone-600">Lista de preparación</p>
                    <div className="mt-2 space-y-1.5">
                      {PREP_ITEMS.map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2 text-stone-800">
                          <input
                            type="checkbox"
                            checked={Boolean(prepDraft[key])}
                            onChange={(e) => {
                              const next = { ...prepDraft, [key]: e.target.checked }
                              setPrepDraft(next)
                              void persistLeadPatch({ preparacion: next })
                            }}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold uppercase text-stone-600">
                        Guion de llamada, visita, preguntas y objeciones
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isMeetingLoading}
                        onClick={handleGenerateMeeting}
                      >
                        {isMeetingLoading ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="mr-1.5 size-3.5" />
                        )}
                        {meeting ? "Volver a generar guion" : "Preparar guion de reunión IA"}
                      </Button>
                    </div>

                    {meeting && (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-md bg-stone-50 p-3">
                            <p className="font-bold text-stone-900">Si llamas</p>
                            <p className="mt-1 whitespace-pre-wrap text-stone-700">{meeting.llamada}</p>
                          </div>
                          <div className="rounded-md bg-stone-50 p-3">
                            <p className="font-bold text-stone-900">Si vas en persona</p>
                            <p className="mt-1 whitespace-pre-wrap text-stone-700">{meeting.visita}</p>
                          </div>
                        </div>

                        <div>
                          <p className="font-bold text-stone-900">Preguntas antes de enseñar nada</p>
                          <ol className="mt-1 list-decimal space-y-1 pl-4 text-stone-700">
                            {meeting.preguntas.map((q, i) => (
                              <li key={i}>{q}</li>
                            ))}
                          </ol>
                        </div>

                        <div>
                          <p className="font-bold text-stone-900">Respuestas a objeciones</p>
                          <div className="mt-1 space-y-2">
                            {meeting.objeciones.map((o, i) => (
                              <div key={i} className="rounded border p-2.5">
                                <p className="font-semibold text-stone-900">«{o.objecion}»</p>
                                <p className="mt-0.5 text-stone-700">{o.respuesta}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PASO 4: PROPUESTA */}
              {fichaTab === "propuesta" && (
                <div className="space-y-4 text-xs">
                  <div className="rounded-lg border p-3.5 space-y-3">
                    <p className="font-semibold uppercase text-stone-600">Calculadora de impacto mensual</p>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label htmlFor="calc-msg" className="text-xs">
                          Mensajes/día
                        </Label>
                        <Input
                          id="calc-msg"
                          type="number"
                          value={calculoDraft.mensajes}
                          onChange={(e) =>
                            setCalculoDraft((c) => ({ ...c, mensajes: Number(e.target.value) || 0 }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="calc-perd" className="text-xs">
                          % sin contestar
                        </Label>
                        <Input
                          id="calc-perd"
                          type="number"
                          value={calculoDraft.perdidos}
                          onChange={(e) =>
                            setCalculoDraft((c) => ({ ...c, perdidos: Number(e.target.value) || 0 }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="calc-res" className="text-xs">
                          % reservarían
                        </Label>
                        <Input
                          id="calc-res"
                          type="number"
                          value={calculoDraft.reservan}
                          onChange={(e) =>
                            setCalculoDraft((c) => ({ ...c, reservan: Number(e.target.value) || 0 }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="calc-val" className="text-xs">
                          Valor medio ({prefs.moneda})
                        </Label>
                        <Input
                          id="calc-val"
                          type="number"
                          value={calculoDraft.valor}
                          onChange={(e) =>
                            setCalculoDraft((c) => ({ ...c, valor: Number(e.target.value) || 0 }))
                          }
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-50 p-3 text-amber-950">
                      <span>
                        Pérdida estimada hoy: <strong>{monthlyLoss.toLocaleString("es-ES")} {prefs.moneda}/mes</strong>{" "}
                        ({(monthlyLoss * 12).toLocaleString("es-ES")} {prefs.moneda}/año)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPriceLoading}
                        onClick={handleGeneratePrice}
                      >
                        {isPriceLoading ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="mr-1.5 size-3.5" />
                        )}
                        Calcular precio recomendado IA
                      </Button>
                    </div>

                    {precioIaDraft && (
                      <div className="rounded-md border bg-stone-50 p-3 space-y-1.5">
                        <p className="font-semibold text-stone-900">
                          Impacto anual estimado: {precioIaDraft.impacto.toLocaleString("es-ES")} {precioIaDraft.moneda} ·
                          Tamaño: {precioIaDraft.tamano || "medio"}
                        </p>
                        <p className="text-stone-700">{precioIaDraft.explicacion}</p>
                      </div>
                    )}
                  </div>

                  <div className="grid gap-3 rounded-lg border p-3.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="prop-impl" className="text-xs">
                        Precio puesta en marcha ({prefs.moneda})
                      </Label>
                      <Input
                        id="prop-impl"
                        type="number"
                        value={implantacionDraft}
                        onChange={(e) => setImplantacionDraft(Number(e.target.value) || 0)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prop-cuota" className="text-xs">
                        Cuota mensual ({prefs.moneda})
                      </Label>
                      <Input
                        id="prop-cuota"
                        type="number"
                        value={cuotaDraft}
                        onChange={(e) => setCuotaDraft(Number(e.target.value) || 0)}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isSavingLead}
                        onClick={() =>
                          persistLeadPatch(
                            {
                              calculo: calculoDraft,
                              precios: { implantacion: implantacionDraft, cuota: cuotaDraft },
                            },
                            "Precios guardados.",
                          )
                        }
                      >
                        Guardar precios
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isSavingLead}
                        onClick={handleCreateProposal}
                        className="bg-amber-800 text-white hover:bg-amber-900"
                      >
                        <FileText className="mr-1.5 size-3.5" /> Crear la propuesta (PDF / Imprimir)
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <DialogFooter className="mt-4 flex flex-col gap-2 border-t pt-3 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedDetail(null)}
                  className="w-full text-xs sm:w-auto"
                >
                  Cerrar
                </Button>
                <Button
                  type="button"
                  disabled={savingId === selectedDetail.id || Boolean(savedIds[selectedDetail.id])}
                  onClick={() => handleSaveToCrm(selectedDetail)}
                  className="w-full bg-amber-800 text-xs text-white hover:bg-amber-900 sm:w-auto"
                >
                  {savingId === selectedDetail.id ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : savedIds[selectedDetail.id] ? (
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                  ) : (
                    <Plus className="mr-1.5 size-3.5" />
                  )}
                  {savedIds[selectedDetail.id] ? "Guardado en CRM" : "Guardar en CRM"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
