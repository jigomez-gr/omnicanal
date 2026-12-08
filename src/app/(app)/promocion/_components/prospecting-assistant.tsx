"use client"

import {
  Building2,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Guitar,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  Star,
  UserCheck,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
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
import {
  ARTIST_DISCIPLINES_FILTER,
  ARTIST_IMPORTANCE_FILTER,
  ENTITY_CATEGORIES_FILTER,
  type ProspectCard,
  type ProspectDetail,
  type ProspectDiagnostic,
  type ProspectMode,
} from "@/lib/prospeccion/types"
import {
  generateProspectDiagnosticAction,
  inspectProspectDetailAction,
  saveProspectToCrmAction,
  searchProspectsArtistsAction,
  searchProspectsEntitiesAction,
  searchProspectsPlacesAction,
} from "../actions"

export function ProspectingAssistant() {
  const router = useRouter()
  const [mode, setMode] = useState<ProspectMode>("salas")
  const [isPending, startTransition] = useTransition()
  const [isDetailLoading, setIsDetailLoading] = useState(false)
  const [isDiagnosticLoading, setIsDiagnosticLoading] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)

  // Filtros Salas (Google Places)
  const [salaTipo, setSalaTipo] = useState("tablao flamenco")
  const [salaCiudad, setSalaCiudad] = useState("Madrid")
  const [salaPais, setSalaPais] = useState("España")

  // Filtros Artistas (OpenRouter + Web)
  const [artDisciplina, setArtDisciplina] = useState<string>("Todos")
  const [artResidencia, setArtResidencia] = useState("")
  const [artImportancia, setArtImportancia] = useState<string>("Todas")
  const [artPalos, setArtPalos] = useState("")
  const [artConsulta, setArtConsulta] = useState("")

  // Filtros Entidades (OpenRouter + Web)
  const [entCategoria, setEntCategoria] = useState<string>("Todas")
  const [entAmbito, setEntAmbito] = useState("")
  const [entTematica, setEntTematica] = useState("flamenco, copla, saetas")
  const [entConsulta, setEntConsulta] = useState("")

  // Resultados y ficha
  const [results, setResults] = useState<ProspectCard[]>([])
  const [nextToken, setNextToken] = useState<string | null>(null)
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({})
  const [selectedDetail, setSelectedDetail] = useState<ProspectDetail | null>(null)
  const [diagnostic, setDiagnostic] = useState<ProspectDiagnostic | null>(null)

  const handleModeChange = (nextMode: ProspectMode) => {
    setMode(nextMode)
    setResults([])
    setNextToken(null)
  }

  const handleSearch = (loadMoreToken?: string) => {
    startTransition(async () => {
      try {
        if (mode === "salas") {
          const res = await searchProspectsPlacesAction({
            tipo: salaTipo,
            ciudad: salaCiudad,
            pais: salaPais,
            token: loadMoreToken,
          })
          setResults((prev) => (loadMoreToken ? [...prev, ...res.negocios] : res.negocios))
          setNextToken(res.siguiente)
          if (!loadMoreToken && res.negocios.length === 0) {
            toast.info("No se encontraron salas con esos criterios.")
          }
          return
        }

        if (mode === "artistas") {
          const res = await searchProspectsArtistsAction({
            disciplina: artDisciplina,
            residencia: artResidencia,
            importancia: artImportancia,
            palos: artPalos,
            consulta: artConsulta,
          })
          setResults(res.negocios)
          setNextToken(null)
          if (res.negocios.length === 0) {
            toast.info("No se encontraron artistas con esos filtros.")
          }
          return
        }

        const res = await searchProspectsEntitiesAction({
          categoria: entCategoria,
          ambito: entAmbito,
          tematica: entTematica,
          consulta: entConsulta,
        })
        setResults(res.negocios)
        setNextToken(null)
        if (res.negocios.length === 0) {
          toast.info("No se encontraron entidades con esos filtros.")
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al buscar clientes.")
      }
    })
  }

  const handleInspect = async (card: ProspectCard) => {
    setIsDetailLoading(true)
    setDiagnostic(null)
    try {
      const detail = await inspectProspectDetailAction(card)
      setSelectedDetail(detail)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo analizar la ficha.")
    } finally {
      setIsDetailLoading(false)
    }
  }

  const handleGenerateDiagnostic = async () => {
    if (!selectedDetail) return
    setIsDiagnosticLoading(true)
    try {
      const diag = await generateProspectDiagnosticAction({ detail: selectedDetail })
      setDiagnostic(diag)
      toast.success("Diagnóstico y mensajes generados.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo generar el diagnóstico IA.")
    } finally {
      setIsDiagnosticLoading(false)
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

      const res = await saveProspectToCrmAction({
        mode: item.mode,
        nombre: item.nombre,
        tipo: item.tipo,
        direccion: item.direccion,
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

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} copiado al portapapeles.`)
    } catch {
      toast.error("No se pudo copiar automáticamente.")
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge className="bg-amber-800 text-white">g · Asistente de Buscar Clientes</Badge>
            <h3 className="mt-1.5 text-base font-bold text-stone-900">
              Prospección de Salas, Artistas Flamencos e Instituciones Culturales
            </h3>
            <p className="text-xs text-stone-600">
              Busca prospectos reales, analiza su web oficial para extraer contactos y guárdalos directamente en tu CRM.
            </p>
          </div>
        </div>

        {/* Selector de 3 modos */}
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
              <div>Salas / Espacios (Maps)</div>
              <div className="text-[11px] font-normal opacity-80">Tablaos, teatros, peñas, escuelas</div>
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
              <div>Artistas Flamencos (Web)</div>
              <div className="text-[11px] font-normal opacity-80">Web oficial y representantes</div>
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
              <div>Instituciones / Festivales</div>
              <div className="text-[11px] font-normal opacity-80">Ayuntamientos, ateneos, festivales</div>
            </div>
          </button>
        </div>

        {/* Filtros por modo */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSearch()
          }}
          className="mt-4 rounded-lg border border-stone-200 bg-stone-50/70 p-4"
        >
          {mode === "salas" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="pros-sala-tipo" className="text-xs">
                  Tipo de sala o espacio
                </Label>
                <Input
                  id="pros-sala-tipo"
                  value={salaTipo}
                  onChange={(e) => setSalaTipo(e.target.value)}
                  placeholder="Ej. tablao flamenco, peña, teatro..."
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
                  placeholder="Ej. Madrid, Sevilla, Jerez..."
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
                  placeholder="España"
                />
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
                  Criterio adicional (opcional)
                </Label>
                <Input
                  id="pros-art-q"
                  value={artConsulta}
                  onChange={(e) => setArtConsulta(e.target.value)}
                  placeholder="Ej. gira 2026, con espectáculo propio..."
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
                  placeholder="Ej. Andalucía, Comunidad de Madrid, Sevilla..."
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
                  placeholder="Ej. flamenco, copla, saetas, programación cultural"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pros-ent-q" className="text-xs">
                  Criterio adicional (opcional)
                </Label>
                <Input
                  id="pros-ent-q"
                  value={entConsulta}
                  onChange={(e) => setEntConsulta(e.target.value)}
                  placeholder="Ej. ciclo otoño, ayudas artes escénicas..."
                />
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-stone-500">
              {mode === "salas"
                ? "Usa Google Places API (New) en el servidor."
                : "Usa OpenRouter con búsqueda web en tiempo real."}
            </p>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-amber-800 text-white hover:bg-amber-900"
            >
              {isPending ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Search className="mr-1.5 size-4" />}
              Buscar clientes
            </Button>
          </div>
        </form>
      </div>

      {/* Resultados */}
      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-stone-900">
              Resultados encontrados ({results.length})
            </h4>
          </div>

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
                          {item.representante
                            ? `Rep.: ${item.representante}`
                            : `Resp.: ${item.responsable}`}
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

                    {item.resumen && <p className="text-xs text-stone-600 line-clamp-2">{item.resumen}</p>}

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
                      Ver ficha y analizar web
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      disabled={savingId === item.id || isSaved}
                      onClick={() => handleSaveToCrm(item)}
                      className={
                        isSaved
                          ? "bg-emerald-700 text-white hover:bg-emerald-700 text-xs"
                          : "bg-amber-800 text-white hover:bg-amber-900 text-xs"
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
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => handleSearch(nextToken)}
              >
                {isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                Cargar más salas
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Modal de ficha enriquecida */}
      <Dialog open={Boolean(selectedDetail)} onOpenChange={(open) => !open && setSelectedDetail(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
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
                </div>
                <DialogDescription>
                  {selectedDetail.tipo} · {selectedDetail.direccion}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                {/* Bloque contacto / representante / responsable */}
                <div className="grid gap-3 rounded-lg border bg-stone-50 p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase text-stone-500">
                      {selectedDetail.mode === "artistas"
                        ? "Representante / Agencia"
                        : selectedDetail.mode === "entidades"
                          ? "Responsable / Organismo"
                          : "Datos de contacto"}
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

                  <div>
                    <p className="text-xs font-semibold uppercase text-stone-500">Canales extraídos</p>
                    <div className="mt-1 space-y-1 text-xs text-stone-800">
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
                      {(selectedDetail.analisisWeb.redes.instagram ||
                        selectedDetail.analisisWeb.redes.facebook) && (
                        <p className="flex flex-wrap gap-2">
                          <strong>Redes:</strong>
                          {selectedDetail.analisisWeb.redes.instagram && (
                            <a
                              href={selectedDetail.analisisWeb.redes.instagram}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-amber-800 hover:underline"
                            >
                              Instagram
                            </a>
                          )}
                          {selectedDetail.analisisWeb.redes.facebook && (
                            <a
                              href={selectedDetail.analisisWeb.redes.facebook}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-amber-800 hover:underline"
                            >
                              Facebook
                            </a>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Análisis web */}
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

                {/* Diagnóstico y primer mensaje IA */}
                <div className="rounded-lg border p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase text-stone-500">
                      Diagnóstico y primer mensaje IA
                    </p>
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
                      {diagnostic ? "Volver a generar" : "Generar diagnóstico y mensajes"}
                    </Button>
                  </div>

                  {diagnostic && (
                    <div className="mt-3 space-y-3 text-xs">
                      <p className="text-stone-700">{diagnostic.resumen}</p>
                      {diagnostic.whatsapp && (
                        <div className="rounded-md bg-emerald-50 p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-emerald-900">Mensaje WhatsApp</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => copyText(diagnostic.whatsapp, "Mensaje de WhatsApp")}
                              className="h-7 px-2 text-xs"
                            >
                              <Copy className="mr-1 size-3" /> Copiar
                            </Button>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-stone-800">{diagnostic.whatsapp}</p>
                        </div>
                      )}
                      {diagnostic.correo.cuerpo && (
                        <div className="rounded-md bg-blue-50 p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-blue-900">
                              Correo: {diagnostic.correo.asunto}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                copyText(
                                  `Asunto: ${diagnostic.correo.asunto}\n\n${diagnostic.correo.cuerpo}`,
                                  "Correo",
                                )
                              }
                              className="h-7 px-2 text-xs"
                            >
                              <Copy className="mr-1 size-3" /> Copiar
                            </Button>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-stone-800">{diagnostic.correo.cuerpo}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter className="mt-4 flex flex-col gap-2 border-t pt-3 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedDetail(null)}
                  className="w-full sm:w-auto text-xs"
                >
                  Cerrar
                </Button>
                <Button
                  type="button"
                  disabled={savingId === selectedDetail.id || Boolean(savedIds[selectedDetail.id])}
                  onClick={() => handleSaveToCrm(selectedDetail)}
                  className="w-full bg-amber-800 text-white hover:bg-amber-900 sm:w-auto text-xs"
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
