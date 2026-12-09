"use client"

import {
  AlertTriangle,
  BellRing,
  Bot,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Globe,
  Guitar,
  Image as ImageIcon,
  Layers,
  Mail,
  Music,
  PlayCircle,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Video,
  X,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { getFlamencoHubSnapshot } from "@/data/flamenco"
import {
  ARTIST_DISCIPLINE_LABELS,
  CONCERT_STATUS_LABELS,
  detectDetailMimeFromPath,
  detectMediaPlatformFromUrl,
  EVENT_KIND_LABELS,
  extractYouTubeVideoId,
  FLAMENCO_CRM_URL,
  FLAMENCO_DETAIL_MIME_LABELS,
  FLAMENCO_DETAIL_MIME_TYPES,
  FLAMENCO_LANDING_URL,
  FLAMENCO_MEDIA_PIECES,
  MEDIA_SOURCE_PLATFORM_LABELS,
  NORMALIZED_COUNTRIES,
  VENUE_KIND_LABELS,
  getCountryNameByCode,
  resolveEffectiveCanDiscussMoney,
  resolveEffectiveCommissionPercent,
  type ArtistDiscipline,
  type EventKind,
  type FlamencoDetailMimeType,
  type MediaSourcePlatform,
  type VenueKind,
} from "@/lib/flamenco/catalog"
import { matchesSearchQuery } from "@/lib/flamenco/search"
import { ProspectingAssistant } from "./prospecting-assistant"
import { SearchToolbar } from "./search-toolbar"
import {
  configureHostingerEmailAction,
  confirmProvisionalBookingAction,
  createArtistAction,
  createArtistDigitalServiceAction,
  createArtistMonthFeatureAction,
  createArtistWebMediaDetailAction,
  createConcertAction,
  createMediaAssetAction,
  createProvisionalBookingAction,
  createRepresentativeAction,
  createVenueAction,
  createVenueContactAction,
  deleteArtistAction,
  deleteArtistDigitalServiceAction,
  deleteArtistMonthFeatureAction,
  deleteArtistWebMediaDetailAction,
  deleteCatalogServiceAction,
  deleteConcertAction,
  deleteMediaAssetAction,
  deleteRepresentativeAction,
  deleteVenueAction,
  deleteVenueContactAction,
  evaluateEmailAutoBookingAction,
  evaluateMinAttendeesAction,
  generateFullMediaPackServerAction,
  notifyProvisionalBookingsAction,
  scrapeWebEntityAction,
  simulateConcertOfferAction,
  updateArtistAction,
  updateArtistDigitalServiceAction,
  updateArtistMonthFeatureAction,
  updateArtistWebMediaDetailAction,
  updateConcertAction,
  updateMediaAssetAction,
  updateRepresentativeAction,
  updateVenueAction,
  updateVenueContactAction,
  updateWhatsappGatewayAction,
  upsertCatalogServiceAction,
} from "../actions"

type Snapshot = Awaited<ReturnType<typeof getFlamencoHubSnapshot>>

type MainSectionKey =
  | "a_correo"
  | "b_mantenimientos"
  | "c_conciertos"
  | "d_simulador"
  | "e_captar_web"
  | "f_servicios_artistas"
  | "g_buscar_clientes"

type MaintenanceSubTabKey =
  | "interpretes_videos"
  | "representantes"
  | "salas_ateneos"
  | "servicios_agenda"
  | "servicios_digitales_y_pasarela"

export function PromocionClient({
  snapshot,
  canManage,
}: {
  snapshot: Snapshot
  canManage: boolean
}) {
  const router = useRouter()
  const [mainSection, setMainSection] = useState<MainSectionKey>("b_mantenimientos")
  const [maintSubTab, setMaintSubTab] = useState<MaintenanceSubTabKey>("interpretes_videos")
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<string | null>(null)

  // ─── Buscadores de cada Maestro / Sección ───
  const [searchArtists, setSearchArtists] = useState("")
  const [appliedArtistSearch, setAppliedArtistSearch] = useState<string | null>(null)
  const [searchReps, setSearchReps] = useState("")
  const [appliedRepsSearch, setAppliedRepsSearch] = useState<string | null>(null)
  const [searchVenues, setSearchVenues] = useState("")
  const [appliedVenuesSearch, setAppliedVenuesSearch] = useState<string | null>(null)
  const [searchCatalogServices, setSearchCatalogServices] = useState("")
  const [appliedCatalogServicesSearch, setAppliedCatalogServicesSearch] = useState<string | null>(null)
  const [searchConcerts, setSearchConcerts] = useState("")
  const [appliedConcertsSearch, setAppliedConcertsSearch] = useState<string | null>(null)
  const [searchDigitalServices, setSearchDigitalServices] = useState("")

  // ─── a) Opción Correo (Hostinger + Evaluador IA de Reservas por Email) ───
  const [hostingerPassword, setHostingerPassword] = useState("")
  const [emailSimSenderName, setEmailSimSenderName] = useState("María López (Peña Flamenca)")
  const [emailSimSenderEmail, setEmailSimSenderEmail] = useState("maria@penaflamenca-demo.es")
  const [emailSimSenderPhone, setEmailSimSenderPhone] = useState("+34 655 998 877")
  const [emailSimSubject, setEmailSimSubject] = useState(
    "Solicitud de reserva de 4 plazas para Noche de Cante y Compás",
  )
  const [emailSimBody, setEmailSimBody] = useState(
    "Hola equipo de Soniquete, queríamos reservar 4 plazas para el concierto de Carmen La Trianera con Diego del Morón.",
  )
  const [emailSimSeats, setEmailSimSeats] = useState("4")
  const [emailSimResult, setEmailSimResult] = useState<{
    decision: string
    summary: string
    autoReplyPreview: string
  } | null>(null)

  // ─── b.1) ABM Intérpretes + Pack de Vídeos ───
  const [editingArtistId, setEditingArtistId] = useState<string | null>(null)
  const [artisticName, setArtisticName] = useState("")
  const [legalName, setLegalName] = useState("")
  const [discipline, setDiscipline] = useState<ArtistDiscipline>("cante")
  const [stylesText, setStylesText] = useState("Soleá, Bulerías, Alegrías, Seguiriya")
  const [bringsGroup, setBringsGroup] = useState(true)
  const [groupFormation, setGroupFormation] = useState(
    "Cante solista + guitarra titular + 2 palmeros + bailaora invitada",
  )
  const [leadGuitarist, setLeadGuitarist] = useState("Diego del Morón")
  const [altGuitarists, setAltGuitarists] = useState("Paco Heredia, Curro de Jerez")
  const [baseCacheEur, setBaseCacheEur] = useState("2200")
  const [minCacheEur, setMinCacheEur] = useState("1500")
  const [artistCountryCode, setArtistCountryCode] = useState("ES")
  const [artistCountryName, setArtistCountryName] = useState("España")
  const [artistCity, setArtistCity] = useState("Madrid")
  const [artistStreetAddress, setArtistStreetAddress] = useState("")
  const [artistPostalCode, setArtistPostalCode] = useState("")
  const [artistEmail, setArtistEmail] = useState("")
  const [artistPhone, setArtistPhone] = useState("")
  const [artistWeb, setArtistWeb] = useState("")
  const [artistLandingSoniqueteCom, setArtistLandingSoniqueteCom] = useState("")
  const [artistInstagramUrl, setArtistInstagramUrl] = useState("")
  const [artistFacebookUrl, setArtistFacebookUrl] = useState("")
  const [artistTelegramUrl, setArtistTelegramUrl] = useState("")
  const [artistTiktokUrl, setArtistTiktokUrl] = useState("")
  const [artistImagenPrincipal, setArtistImagenPrincipal] = useState("")
  const [artistMimeType, setArtistMimeType] = useState<string>(".jpg")
  const [artistPatReal, setArtistPatReal] = useState("")
  const [artistBio, setArtistBio] = useState("")
  const [showBioPreview, setShowBioPreview] = useState(false)
  const [artistRepId, setArtistRepId] = useState<string>(snapshot.representatives[0]?.id ?? "")
  const [expandedArtistIdForVideos, setExpandedArtistIdForVideos] = useState<string | null>(null)
  const [expandedArtistIdForDetails, setExpandedArtistIdForDetails] = useState<string | null>(null)
  const [expandedArtistIdForMonthFeatures, setExpandedArtistIdForMonthFeatures] = useState<string | null>(null)
  const [isArtistModalOpen, setIsArtistModalOpen] = useState(false)
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [isMonthFeatureModalOpen, setIsMonthFeatureModalOpen] = useState(false)
  const [isConcertModalOpen, setIsConcertModalOpen] = useState(false)
  const [isProvisionalModalOpen, setIsProvisionalModalOpen] = useState(false)
  const [isRepModalOpen, setIsRepModalOpen] = useState(false)
  const [isVenueModalOpen, setIsVenueModalOpen] = useState(false)
  const [isCatalogServiceModalOpen, setIsCatalogServiceModalOpen] = useState(false)
  const [expandedRepIdForArtists, setExpandedRepIdForArtists] = useState<string | null>(null)

  // ─── Master/Detail: Artista del Mes (año, mes, urllandingartistames) ───
  const [editingMonthFeatureId, setEditingMonthFeatureId] = useState<string | null>(null)
  const [monthFeatureArtistId, setMonthFeatureArtistId] = useState<string>(snapshot.artists[0]?.id ?? "")
  const [monthFeatureYear, setMonthFeatureYear] = useState<string>(String(new Date().getFullYear()))
  const [monthFeatureMonth, setMonthFeatureMonth] = useState<string>(
    String(new Date().getMonth() + 1).padStart(2, "0"),
  )
  const [monthFeatureUrl, setMonthFeatureUrl] = useState("")
  const [monthFeatureTexto, setMonthFeatureTexto] = useState("")
  const [monthFeatureUrl2, setMonthFeatureUrl2] = useState("")
  const [monthFeatureTexto2, setMonthFeatureTexto2] = useState("")
  const [monthFeatureUrl3, setMonthFeatureUrl3] = useState("")
  const [monthFeatureTexto3, setMonthFeatureTexto3] = useState("")

  // ─── Master/Detail: Material Multimedia para Web ───
  const [editingDetailId, setEditingDetailId] = useState<string | null>(null)
  const [detailArtistId, setDetailArtistId] = useState<string>(snapshot.artists[0]?.id ?? "")
  const [detailPath, setDetailPath] = useState("")
  const [detailTipoMime, setDetailTipoMime] = useState<FlamencoDetailMimeType>(".jpg")
  const [detailPertenecePack, setDetailPertenecePack] = useState(false)
  const [detailTextoMostrar, setDetailTextoMostrar] = useState("")
  const [showDetailTextoPreview, setShowDetailTextoPreview] = useState(false)
  const [detailTooltip, setDetailTooltip] = useState("")
  const [showDetailTooltipPreview, setShowDetailTooltipPreview] = useState(false)
  const [detailVisibleWeb, setDetailVisibleWeb] = useState(true)
  const [detailOrden, setDetailOrden] = useState("0")

  // ABM Pieza Multimedia
  const [editingMediaId, setEditingMediaId] = useState<string | null>(null)
  const [selectedArtistIdForMedia, setSelectedArtistIdForMedia] = useState<string>(
    snapshot.artists[0]?.id ?? "",
  )
  const [selectedConcertIdForMedia, setSelectedConcertIdForMedia] = useState<string>("")
  const [pieceCode, setPieceCode] = useState<string>(FLAMENCO_MEDIA_PIECES[0].code)
  const [customPieceLabel, setCustomPieceLabel] = useState("")
  const [sourcePlatform, setSourcePlatform] = useState<MediaSourcePlatform>("plataforma")
  const [customTitle, setCustomTitle] = useState("")
  const [pieceUrl, setPieceUrl] = useState("")
  const [customUse, setCustomUse] = useState("")

  // ─── b.2) ABM Representantes ───
  const [editingRepId, setEditingRepId] = useState<string | null>(null)
  const [repName, setRepName] = useState("")
  const [repAgency, setRepAgency] = useState("soniqueteflamenco.com")
  const [repRoleKind, setRepRoleKind] = useState<
    "manager" | "booking_agent" | "apoderado" | "productor"
  >("manager")
  const [repCommission, setRepCommission] = useState("15")
  const [repCanDiscussMoney, setRepCanDiscussMoney] = useState(false)
  const [repArtistDetails, setRepArtistDetails] = useState<
    Record<
      string,
      {
        commissionPercent: number
        canDiscussMoneyDirectly: boolean | null
        mutualAgreementConfirmed: boolean
      }
    >
  >({})
  const [repPhone, setRepPhone] = useState("")
  const [repEmail, setRepEmail] = useState("")
  const [repCountryCode, setRepCountryCode] = useState("ES")
  const [repCountryName, setRepCountryName] = useState("España")
  const [repCity, setRepCity] = useState("Madrid")
  const [repStreetAddress, setRepStreetAddress] = useState("")
  const [repPostalCode, setRepPostalCode] = useState("")
  const [repNotes, setRepNotes] = useState("")
  const [repSelectedArtistIds, setRepSelectedArtistIds] = useState<string[]>([])
  const [repMutualAgreement, setRepMutualAgreement] = useState(true)
  const [artistToAddId, setArtistToAddId] = useState("")
  const [viewingArtist, setViewingArtist] = useState<Snapshot["artists"][number] | null>(null)

  // ─── b.3) ABM Salas, Ateneos y Admón. ───
  const [editingVenueId, setEditingVenueId] = useState<string | null>(null)
  const [venueName, setVenueName] = useState("")
  const [venueKind, setVenueKind] = useState<string>("sala_flamenco")
  const [venueCountryCode, setVenueCountryCode] = useState("ES")
  const [venueCountryName, setVenueCountryName] = useState("España")
  const [venueCity, setVenueCity] = useState("Madrid")
  const [venueStreetAddress, setVenueStreetAddress] = useState("")
  const [venuePostalCode, setVenuePostalCode] = useState("")
  const [venueCapacity, setVenueCapacity] = useState("200")
  const [venueBudget, setVenueBudget] = useState("2400")
  const [venueProgrammer, setVenueProgrammer] = useState("")
  const [venueEmail, setVenueEmail] = useState("")
  const [venuePhone, setVenuePhone] = useState("")
  const [venueWeb, setVenueWeb] = useState("")
  const [venueNotes, setVenueNotes] = useState("")
  const [venueContactsDraft, setVenueContactsDraft] = useState<
    Array<{
      cargo: string
      nombreApellidos: string
      movil: string
      email: string
      textoLibre: string
    }>
  >([])
  const [expandedVenueIdForContacts, setExpandedVenueIdForContacts] = useState<string | null>(null)
  const [isVenueContactModalOpen, setIsVenueContactModalOpen] = useState(false)
  const [editingVenueContactId, setEditingVenueContactId] = useState<string | null>(null)
  const [vcVenueId, setVcVenueId] = useState("")
  const [vcCargo, setVcCargo] = useState("")
  const [vcNombreApellidos, setVcNombreApellidos] = useState("")
  const [vcMovil, setVcMovil] = useState("")
  const [vcEmail, setVcEmail] = useState("")
  const [vcTextoLibre, setVcTextoLibre] = useState("")

  // ─── b.4) ABM Servicios y Actividades Unificados (Agenda + Landing + Agente Único) ───
  const [editingCatalogServiceId, setEditingCatalogServiceId] = useState<string | null>(null)
  const [svcName, setSvcName] = useState("")
  const [svcCategory, setSvcCategory] = useState("Conciertos y Galas Flamencas")
  const [svcType, setSvcType] = useState<"event" | "recurring">("event")
  const [svcDuration, setSvcDuration] = useState("85")
  const [svcPrice, setSvcPrice] = useState("25")
  const [svcDescription, setSvcDescription] = useState("")
  const [svcEventDatesText, setSvcEventDatesText] = useState("")
  const [svcScheduleText, setSvcScheduleText] = useState("20:30 h (Apertura 20:00 h)")
  const [svcSinFecha, setSvcSinFecha] = useState(false)
  const [svcTextoSinFecha, setSvcTextoSinFecha] = useState(
    "Reserva provisional sin compromiso: te avisamos por WhatsApp, SMS o correo al fijarse fecha y quórum.",
  )
  const [svcSinPrecio, setSvcSinPrecio] = useState(false)
  const [svcTextoSinPrecio, setSvcTextoSinPrecio] = useState("")
  const [svcTextoEspecifico, setSvcTextoEspecifico] = useState("")
  const [svcFlyerUrl, setSvcFlyerUrl] = useState(
    "/api/media/stream/flyers/flyer-generico-horizontal.png",
  )
  const [svcVideoUrl, setSvcVideoUrl] = useState(
    "/api/media/stream/services/act-1-presentacion.mp4",
  )
  const [svcMinPeople, setSvcMinPeople] = useState("1")
  const [svcMaxPeople, setSvcMaxPeople] = useState("150")
  const [svcArtistId, setSvcArtistId] = useState<string>(snapshot.artists[0]?.id ?? "")
  const [svcVenueId, setSvcVenueId] = useState<string>(snapshot.venues[0]?.id ?? "")

  // ─── b.5) Pasarela WhatsApp (Evolution API / YCloud / Meta) ───
  const [waProvider, setWaProvider] = useState<"evolution" | "ycloud" | "meta">(
    snapshot.whatsappGateway.provider,
  )
  const [waNumber, setWaNumber] = useState(snapshot.whatsappGateway.whatsappNumber)
  const [evoApiUrl, setEvoApiUrl] = useState(snapshot.whatsappGateway.evolutionApiUrl)
  const [evoInstance, setEvoInstance] = useState(snapshot.whatsappGateway.evolutionInstanceName)
  const [evoApiKey, setEvoApiKey] = useState("")
  const [ycloudApiKey, setYcloudApiKey] = useState("")
  const [metaPhoneId, setMetaPhoneId] = useState(snapshot.whatsappGateway.metaPhoneNumberId)
  const [metaWabaId, setMetaWabaId] = useState(snapshot.whatsappGateway.metaWabaId)
  const [metaToken, setMetaToken] = useState("")
  const [emailAutoBookingEnabled, setEmailAutoBookingEnabled] = useState(
    snapshot.whatsappGateway.emailAutoBookingEnabled,
  )

  // ─── c) ABM Conciertos, Eventos y Reservas Provisionales ───
  const [editingConcertId, setEditingConcertId] = useState<string | null>(null)
  const [concertTitle, setConcertTitle] = useState("")
  const [eventKind, setEventKind] = useState<EventKind>("concierto")
  const [concertArtistId, setConcertArtistId] = useState(snapshot.artists[0]?.id ?? "")
  const [concertVenueId, setConcertVenueId] = useState<string>(snapshot.venues[0]?.id ?? "")
  const [concertDateIso, setConcertDateIso] = useState(() => {
    const d = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000)
    return d.toISOString().slice(0, 16)
  })
  const [dateAndPlaceTbd, setDateAndPlaceTbd] = useState(false)
  const [provisionalBookingsOpen, setProvisionalBookingsOpen] = useState(false)
  const [autoNotifyToConfirm, setAutoNotifyToConfirm] = useState(true)
  const [cancelIfBelowMinAttendees, setCancelIfBelowMinAttendees] = useState(true)
  const [minAttendees, setMinAttendees] = useState("50")
  const [currentAttendees, setCurrentAttendees] = useState("12")
  const [concertCache, setConcertCache] = useState("2600")
  const [concertTicket, setConcertTicket] = useState("24")
  const [concertGuitarist, setConcertGuitarist] = useState("Diego del Morón")
  const [concertStatus, setConcertStatus] = useState<
    "propuesta" | "provisional" | "negociacion" | "confirmado" | "celebrado" | "cancelado"
  >("propuesta")
  const [concertNotes, setConcertNotes] = useState("")

  // Reservas provisionales
  const [provConcertId, setProvConcertId] = useState(snapshot.concerts[0]?.id ?? "")
  const [provAttendeeName, setProvAttendeeName] = useState("")
  const [provAttendeePhone, setProvAttendeePhone] = useState("")
  const [provSeats, setProvSeats] = useState("2")
  const [confirmVenueForEventId, setConfirmVenueForEventId] = useState(snapshot.venues[0]?.id ?? "")
  const [confirmDateForEventIso, setConfirmDateForEventIso] = useState(() => {
    const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    return d.toISOString().slice(0, 16)
  })

  // ─── d) Simulador de Ofertas → Envíos ───
  const [offerTitle, setOfferTitle] = useState(
    "Ciclo de Otoño · Recital Cante y Toque con Cuadro Flamenco",
  )
  const [offerArtistId, setOfferArtistId] = useState(snapshot.artists[0]?.id ?? "")
  const [offerVenueId, setOfferVenueId] = useState(snapshot.venues[0]?.id ?? "")
  const [offerDateText, setOfferDateText] = useState("Viernes 20 de Noviembre · 21:00 h")
  const [offerCache, setOfferCache] = useState("2500")

  // ─── e) Captar Salas / Artistas Web ───
  const [scrapeTargetType, setScrapeTargetType] = useState<"venue" | "artist">("venue")
  const [scrapeUrl, setScrapeUrl] = useState("https://corraldelamoreria.com")
  const [scrapeFallbackName, setScrapeFallbackName] = useState("")
  const [scrapeCity, setScrapeCity] = useState("Madrid")

  // ─── f) ABM Servicios Digitales a Artistas ───
  const [editingDigitalServiceId, setEditingDigitalServiceId] = useState<string | null>(null)
  const [packArtistId, setPackArtistId] = useState(snapshot.artists[0]?.id ?? "")
  const [packPresetIdx, setPackPresetIdx] = useState(0)
  const [packCustomName, setPackCustomName] = useState("")
  const [packStatus, setPackStatus] = useState<
    "propuesta" | "activo" | "en_produccion" | "entregado" | "pausado"
  >("en_produccion")
  const [packDomain, setPackDomain] = useState("artista.soniqueteflamenco.com")
  const [packSetupEur, setPackSetupEur] = useState("950")
  const [packMonthlyEur, setPackMonthlyEur] = useState("190")
  const [packNotes, setPackNotes] = useState("")

  // ─── Modal de reconfirmación de eliminación y prevención de huérfanos ───
  interface DeletionConfirmation {
    title: string
    entityName: string
    description?: string
    warnings: string[]
    onConfirm: () => Promise<void>
  }
  const [deletionConfirm, setDeletionConfirm] = useState<DeletionConfirmation | null>(null)

  // ─── Listas filtradas por búsqueda (parcial, insensible a mayúsculas y tildes) ───
  const filteredArtists = useMemo(() => {
    if (appliedArtistSearch === null) return []
    return snapshot.artists.filter((a) => {
      const rep = snapshot.representatives.find((r) => r.id === a.representativeId)
      return matchesSearchQuery(appliedArtistSearch, [
        a.artisticName,
        a.legalName,
        a.discipline,
        ARTIST_DISCIPLINE_LABELS[a.discipline as ArtistDiscipline],
        a.countryCode,
        a.countryName,
        a.city,
        a.streetAddress,
        a.postalCode,
        a.styles,
        a.email,
        a.phone,
        rep?.fullName,
        rep?.agencyName,
      ])
    })
  }, [snapshot.artists, snapshot.representatives, appliedArtistSearch])

  function handleSearchArtists(query: string) {
    setExpandedArtistIdForVideos(null)
    setExpandedArtistIdForDetails(null)
    setExpandedArtistIdForMonthFeatures(null)
    setAppliedArtistSearch(query)
  }

  function handleClearArtists() {
    setSearchArtists("")
    setAppliedArtistSearch(null)
    setExpandedArtistIdForVideos(null)
    setExpandedArtistIdForDetails(null)
    setExpandedArtistIdForMonthFeatures(null)
  }

  const filteredReps = useMemo(() => {
    if (appliedRepsSearch === null) return []
    return snapshot.representatives.filter((r) =>
      matchesSearchQuery(appliedRepsSearch, [
        r.fullName,
        r.agencyName,
        r.countryCode,
        r.countryName,
        r.city,
        r.streetAddress,
        r.postalCode,
        r.roleKind,
        r.email,
        r.phone,
      ]),
    )
  }, [snapshot.representatives, appliedRepsSearch])

  function handleSearchReps(query: string) {
    setAppliedRepsSearch(query)
  }

  function handleClearReps() {
    setSearchReps("")
    setAppliedRepsSearch(null)
  }

  const filteredVenues = useMemo(() => {
    if (appliedVenuesSearch === null) return []
    return snapshot.venues.filter((v) =>
      matchesSearchQuery(appliedVenuesSearch, [
        v.name,
        v.countryCode,
        v.countryName,
        v.city,
        v.streetAddress,
        v.postalCode,
        v.kind,
        VENUE_KIND_LABELS[v.kind as VenueKind],
        v.programmerName,
        v.email,
        v.phone,
      ]),
    )
  }, [snapshot.venues, appliedVenuesSearch])

  function handleSearchVenues(query: string) {
    setAppliedVenuesSearch(query)
  }

  function handleClearVenues() {
    setSearchVenues("")
    setAppliedVenuesSearch(null)
  }

  const filteredCatalogServices = useMemo(() => {
    if (appliedCatalogServicesSearch === null) return []
    return snapshot.catalogServices.filter((s) => {
      const artist = snapshot.artists.find((a) => a.id === s.artistId)
      return matchesSearchQuery(appliedCatalogServicesSearch, [
        s.name,
        s.category,
        s.description,
        s.eventDatesText,
        artist?.artisticName,
      ])
    })
  }, [snapshot.catalogServices, snapshot.artists, appliedCatalogServicesSearch])

  function handleSearchCatalogServices(query: string) {
    setAppliedCatalogServicesSearch(query)
  }

  function handleClearCatalogServices() {
    setSearchCatalogServices("")
    setAppliedCatalogServicesSearch(null)
  }

  const filteredConcerts = useMemo(() => {
    if (appliedConcertsSearch === null) return []
    return snapshot.concerts.filter((c) => {
      const artist = snapshot.artists.find((a) => a.id === c.artistId)
      const venue = snapshot.venues.find((v) => v.id === c.venueId)
      return matchesSearchQuery(appliedConcertsSearch, [
        c.title,
        c.eventKind,
        EVENT_KIND_LABELS[c.eventKind as EventKind],
        c.status,
        CONCERT_STATUS_LABELS[c.status],
        artist?.artisticName,
        venue?.name,
        venue?.city,
      ])
    })
  }, [snapshot.concerts, snapshot.artists, snapshot.venues, appliedConcertsSearch])

  function handleSearchConcerts(query: string) {
    setAppliedConcertsSearch(query)
  }

  function handleClearConcerts() {
    setSearchConcerts("")
    setAppliedConcertsSearch(null)
  }

  const filteredDigitalServices = useMemo(() => {
    return snapshot.digitalServices.filter((ds) => {
      const artist = snapshot.artists.find((a) => a.id === ds.artistId)
      return matchesSearchQuery(searchDigitalServices, [
        ds.packName,
        ds.status,
        ds.landingDomain,
        artist?.artisticName,
      ])
    })
  }, [snapshot.digitalServices, snapshot.artists, searchDigitalServices])

  // ─── Helpers para cargar registros en modo Modificación (Edición) ───
  function loadArtistForEdit(a: Snapshot["artists"][number]) {
    setEditingArtistId(a.id)
    setArtisticName(a.artisticName)
    setLegalName(a.legalName ?? "")
    setDiscipline((a.discipline as ArtistDiscipline) || "cante")
    setStylesText(Array.isArray(a.styles) ? a.styles.join(", ") : "Soleá, Bulerías")
    setBringsGroup(a.bringsGroup)
    setGroupFormation(a.groupFormation)
    setLeadGuitarist(a.leadGuitarist ?? "")
    setAltGuitarists(
      Array.isArray(a.alternateGuitarists) ? a.alternateGuitarists.join(", ") : "",
    )
    setBaseCacheEur(String(a.baseCacheEur))
    setMinCacheEur(String(a.minCacheEur))
    setArtistCountryCode(a.countryCode || "ES")
    setArtistCountryName(a.countryName || getCountryNameByCode(a.countryCode))
    setArtistCity(a.city)
    setArtistStreetAddress(a.streetAddress ?? "")
    setArtistPostalCode(a.postalCode ?? "")
    setArtistEmail(a.email ?? "")
    setArtistPhone(a.phone ?? "")
    setArtistWeb(a.websiteUrl ?? "")
    setArtistLandingSoniqueteCom(a.landingsoniquetecom ?? "")
    setArtistInstagramUrl(a.instagramUrl ?? a.instagramHandle ?? "")
    setArtistFacebookUrl(a.facebookUrl ?? "")
    setArtistTelegramUrl(a.telegramUrl ?? "")
    setArtistTiktokUrl(a.tiktokUrl ?? "")
    setArtistImagenPrincipal(a.imagenprincipal ?? "")
    setArtistMimeType(a.mimeType ?? ".jpg")
    setArtistPatReal(a.patreal ?? "")
    setArtistBio(a.biography ?? "")
    setArtistRepId(a.representativeId ?? "")
    setIsArtistModalOpen(true)
    setFeedback(`Editando intérprete «${a.artisticName}». Modifica los campos y pulsa Guardar.`)
  }

  function resetArtistForm() {
    setEditingArtistId(null)
    setArtisticName("")
    setLegalName("")
    setArtistBio("")
    setArtistCountryCode("ES")
    setArtistCountryName("España")
    setArtistCity("Madrid")
    setArtistStreetAddress("")
    setArtistPostalCode("")
    setArtistEmail("")
    setArtistPhone("")
    setArtistWeb("")
    setArtistLandingSoniqueteCom("")
    setArtistInstagramUrl("")
    setArtistFacebookUrl("")
    setArtistTelegramUrl("")
    setArtistTiktokUrl("")
    setArtistImagenPrincipal("")
    setArtistMimeType(".jpg")
    setArtistPatReal("")
    setIsArtistModalOpen(false)
  }

  function openNewArtistModal() {
    resetArtistForm()
    setIsArtistModalOpen(true)
  }

  function handleModifyArtistDirectly(artist: Snapshot["artists"][number]) {
    setViewingArtist(null)
    setMaintSubTab("interpretes_videos")
    loadArtistForEdit(artist)
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  function loadDetailForEdit(d: NonNullable<Snapshot["webMediaDetails"]>[number]) {
    setEditingDetailId(d.id)
    setDetailArtistId(d.artistId)
    setDetailPath(d.path)
    setDetailTipoMime((d.tipoMime as FlamencoDetailMimeType) || ".jpg")
    setDetailPertenecePack(d.pertenecePack)
    setDetailTextoMostrar(d.textoMostrar)
    setDetailTooltip(d.tooltip)
    setDetailVisibleWeb(d.visibleWeb)
    setDetailOrden(String(d.orden ?? 0))
    setIsDetailModalOpen(true)
    setFeedback(`Editando detalle multimedia «${d.textoMostrar || d.path}».`)
  }

  function resetDetailForm(artistId?: string) {
    setEditingDetailId(null)
    setDetailArtistId(artistId ?? snapshot.artists[0]?.id ?? "")
    setDetailPath("")
    setDetailTipoMime(".jpg")
    setDetailPertenecePack(false)
    setDetailTextoMostrar("")
    setShowDetailTextoPreview(false)
    setDetailTooltip("")
    setShowDetailTooltipPreview(false)
    setDetailVisibleWeb(true)
    setDetailOrden("0")
    setIsDetailModalOpen(false)
  }

  function loadMediaForEdit(m: Snapshot["mediaAssets"][number]) {
    setEditingMediaId(m.id)
    setSelectedArtistIdForMedia(m.artistId ?? "")
    setSelectedConcertIdForMedia(m.concertId ?? "")
    setPieceCode(m.pieceCode)
    setCustomPieceLabel(m.customPieceLabel ?? "")
    setSourcePlatform((m.sourcePlatform as MediaSourcePlatform) || "plataforma")
    setCustomTitle(m.title)
    setPieceUrl(m.fileUrl)
    setCustomUse(m.recommendedUse)
    setIsMediaModalOpen(true)
    setFeedback(`Editando pieza multimedia «${m.title}».`)
  }

  function resetMediaForm() {
    setEditingMediaId(null)
    setCustomTitle("")
    setPieceUrl("")
    setCustomUse("")
    setCustomPieceLabel("")
    setIsMediaModalOpen(false)
  }

  function loadMonthFeatureForEdit(f: NonNullable<Snapshot["artistMonthFeatures"]>[number]) {
    setEditingMonthFeatureId(f.id)
    setMonthFeatureArtistId(f.artistId)
    setMonthFeatureYear(f.year)
    setMonthFeatureMonth(f.month)
    setMonthFeatureUrl(f.urllandingartistames)
    setMonthFeatureTexto(f.textolandingartistames ?? "")
    setMonthFeatureUrl2(f.urllandingartistames2 ?? "")
    setMonthFeatureTexto2(f.textolandingartistames2 ?? "")
    setMonthFeatureUrl3(f.urllandingartistames3 ?? "")
    setMonthFeatureTexto3(f.textolandingartistames3 ?? "")
    setIsMonthFeatureModalOpen(true)
    setFeedback(`Editando Artista del Mes (${f.month}/${f.year}).`)
  }

  function resetMonthFeatureForm(artistId?: string) {
    setEditingMonthFeatureId(null)
    setMonthFeatureArtistId(artistId ?? snapshot.artists[0]?.id ?? "")
    setMonthFeatureYear(String(new Date().getFullYear()))
    setMonthFeatureMonth(String(new Date().getMonth() + 1).padStart(2, "0"))
    setMonthFeatureUrl("")
    setMonthFeatureTexto("")
    setMonthFeatureUrl2("")
    setMonthFeatureTexto2("")
    setMonthFeatureUrl3("")
    setMonthFeatureTexto3("")
    setIsMonthFeatureModalOpen(false)
  }

  function loadRepForEdit(r: Snapshot["representatives"][number]) {
    setEditingRepId(r.id)
    setRepName(r.fullName)
    setRepAgency(r.agencyName ?? "")
    setRepRoleKind(
      (r.roleKind as "manager" | "booking_agent" | "apoderado" | "productor") || "manager",
    )
    setRepCommission(String(r.commissionPercent))
    setRepCanDiscussMoney(Boolean(r.canDiscussMoneyDirectly))
    setRepPhone(r.phone ?? "")
    setRepEmail(r.email ?? "")
    setRepCountryCode(r.countryCode || "ES")
    setRepCountryName(r.countryName || getCountryNameByCode(r.countryCode))
    setRepCity(r.city)
    setRepStreetAddress(r.streetAddress ?? "")
    setRepPostalCode(r.postalCode ?? "")
    setRepNotes(r.notes ?? "")
    const assignedArtists = snapshot.artists.filter((a) => a.representativeId === r.id)
    setRepSelectedArtistIds(assignedArtists.map((a) => a.id))
    const detailMap: Record<
      string,
      {
        commissionPercent: number
        canDiscussMoneyDirectly: boolean | null
        mutualAgreementConfirmed: boolean
      }
    > = {}
    for (const art of assignedArtists) {
      const existing = (snapshot.representativeArtists ?? []).find(
        (ra) => ra.representativeId === r.id && ra.artistId === art.id,
      )
      detailMap[art.id] = {
        commissionPercent: existing?.commissionPercent ?? 0,
        canDiscussMoneyDirectly: existing?.canDiscussMoneyDirectly ?? null,
        mutualAgreementConfirmed: existing?.mutualAgreementConfirmed ?? art.representativeAgreed ?? true,
      }
    }
    setRepArtistDetails(detailMap)
    setRepMutualAgreement(true)
    setArtistToAddId("")
    setIsRepModalOpen(true)
    setFeedback(`Editando representante «${r.fullName}».`)
  }

  function resetRepForm() {
    setEditingRepId(null)
    setRepName("")
    setRepPhone("")
    setRepEmail("")
    setRepCountryCode("ES")
    setRepCountryName("España")
    setRepCity("Madrid")
    setRepStreetAddress("")
    setRepPostalCode("")
    setRepNotes("")
    setRepCanDiscussMoney(false)
    setRepSelectedArtistIds([])
    setRepArtistDetails({})
    setRepMutualAgreement(true)
    setArtistToAddId("")
    setIsRepModalOpen(false)
  }

  function openNewRepModal() {
    resetRepForm()
    setIsRepModalOpen(true)
  }

  function loadVenueForEdit(v: Snapshot["venues"][number]) {
    setEditingVenueId(v.id)
    setVenueName(v.name)
    setVenueKind((v.kind as VenueKind) || "sala_flamenco")
    setVenueCountryCode(v.countryCode || "ES")
    setVenueCountryName(v.countryName || getCountryNameByCode(v.countryCode))
    setVenueCity(v.city)
    setVenueStreetAddress(v.streetAddress ?? v.address ?? "")
    setVenuePostalCode(v.postalCode ?? "")
    setVenueCapacity(String(v.capacity))
    setVenueBudget(String(v.typicalBudgetEur))
    setVenueProgrammer(v.programmerName ?? "")
    setVenueEmail(v.email ?? "")
    setVenuePhone(v.phone ?? "")
    setVenueWeb(v.websiteUrl ?? "")
    setVenueNotes(v.notes ?? "")
    setVenueContactsDraft(
      (snapshot.venueContacts ?? [])
        .filter((c) => c.venueId === v.id)
        .map((c) => ({
          cargo: c.cargo,
          nombreApellidos: c.nombreApellidos,
          movil: c.movil ?? "",
          email: c.email ?? "",
          textoLibre: c.textoLibre,
        })),
    )
    setIsVenueModalOpen(true)
    setFeedback(`Editando sala/entidad «${v.name}».`)
  }

  function resetVenueForm() {
    setEditingVenueId(null)
    setVenueName("")
    setVenueCountryCode("ES")
    setVenueCountryName("España")
    setVenueCity("Madrid")
    setVenueStreetAddress("")
    setVenuePostalCode("")
    setVenueProgrammer("")
    setVenueEmail("")
    setVenuePhone("")
    setVenueWeb("")
    setVenueNotes("")
    setVenueContactsDraft([])
    setIsVenueModalOpen(false)
  }

  function openNewVenueModal() {
    resetVenueForm()
    setIsVenueModalOpen(true)
  }

  function loadVenueContactForEdit(c: NonNullable<Snapshot["venueContacts"]>[number]) {
    setEditingVenueContactId(c.id)
    setVcVenueId(c.venueId)
    setVcCargo(c.cargo)
    setVcNombreApellidos(c.nombreApellidos)
    setVcMovil(c.movil ?? "")
    setVcEmail(c.email ?? "")
    setVcTextoLibre(c.textoLibre)
    setIsVenueContactModalOpen(true)
  }

  function resetVenueContactForm(venueId?: string) {
    setEditingVenueContactId(null)
    setVcVenueId(venueId ?? "")
    setVcCargo("")
    setVcNombreApellidos("")
    setVcMovil("")
    setVcEmail("")
    setVcTextoLibre("")
    setIsVenueContactModalOpen(false)
  }

  function loadCatalogServiceForEdit(s: Snapshot["catalogServices"][number]) {
    setEditingCatalogServiceId(s.id)
    setSvcName(s.name)
    setSvcCategory(s.category ?? "Conciertos y Galas Flamencas")
    setSvcType(s.serviceType === "event" ? "event" : "recurring")
    setSvcDuration(String(s.durationMin))
    setSvcPrice(String(s.price ?? 0))
    setSvcDescription(s.description ?? s.descriptionForAgent ?? "")
    setSvcEventDatesText(s.eventDatesText ?? "")
    setSvcScheduleText(s.scheduleText ?? "")
    setSvcSinFecha(Boolean(s.sinfechadefinitiva))
    setSvcTextoSinFecha(s.textosinfechadefinitiva ?? "")
    setSvcSinPrecio(Boolean(s.sinpreciodefinitivo))
    setSvcTextoSinPrecio(s.textosinpreciodefinitivo ?? "")
    setSvcTextoEspecifico(s.textoespecifico ?? "")
    setSvcFlyerUrl(s.flyerUrl ?? "/api/media/stream/flyers/flyer-generico-horizontal.png")
    setSvcVideoUrl(s.videoUrl ?? "/api/media/stream/services/act-1-presentacion.mp4")
    setSvcMinPeople(String(s.minPeople))
    setSvcMaxPeople(String(s.maxPeople))
    setSvcArtistId(s.artistId ?? "")
    setSvcVenueId(s.venueId ?? "")
    setIsCatalogServiceModalOpen(true)
    setFeedback(`Editando servicio unificado «${s.name}».`)
  }

  function resetCatalogServiceForm() {
    setEditingCatalogServiceId(null)
    setSvcName("")
    setSvcDescription("")
    setSvcEventDatesText("")
    setSvcTextoEspecifico("")
    setIsCatalogServiceModalOpen(false)
  }

  function openNewCatalogServiceModal() {
    resetCatalogServiceForm()
    setIsCatalogServiceModalOpen(true)
  }

  function loadConcertForEdit(c: Snapshot["concerts"][number]) {
    setEditingConcertId(c.id)
    setConcertTitle(c.title)
    setEventKind((c.eventKind as EventKind) || "concierto")
    setConcertArtistId(c.artistId)
    setConcertVenueId(c.venueId ?? "")
    setConcertDateIso(new Date(c.startsAt).toISOString().slice(0, 16))
    setDateAndPlaceTbd(c.dateAndPlaceTbd)
    setProvisionalBookingsOpen(c.provisionalBookingsOpen)
    setAutoNotifyToConfirm(c.autoNotifyToConfirm)
    setCancelIfBelowMinAttendees(c.cancelIfBelowMinAttendees)
    setMinAttendees(String(c.minAttendees))
    setCurrentAttendees(String(c.currentAttendees))
    setConcertCache(String(c.agreedCacheEur))
    setConcertTicket(String(c.ticketPriceEur))
    setConcertGuitarist(c.guitaristName ?? "")
    setConcertStatus(
      (c.status as
        | "propuesta"
        | "provisional"
        | "negociacion"
        | "confirmado"
        | "celebrado"
        | "cancelado") || "propuesta",
    )
    setConcertNotes(c.notes ?? "")
    setIsConcertModalOpen(true)
    setFeedback(`Editando evento/concierto «${c.title}».`)
  }

  function resetConcertForm() {
    setEditingConcertId(null)
    setConcertTitle("")
    setConcertNotes("")
    setIsConcertModalOpen(false)
  }

  function openNewConcertModal() {
    resetConcertForm()
    setIsConcertModalOpen(true)
  }

  function loadDigitalServiceForEdit(ds: Snapshot["digitalServices"][number]) {
    setEditingDigitalServiceId(ds.id)
    setPackArtistId(ds.artistId)
    setPackCustomName(ds.packName)
    setPackStatus(
      (ds.status as "propuesta" | "activo" | "en_produccion" | "entregado" | "pausado") ||
        "en_produccion",
    )
    setPackDomain(ds.landingDomain ?? "")
    setPackSetupEur(String(ds.setupFeeEur))
    setPackMonthlyEur(String(ds.monthlyFeeEur))
    setPackNotes(ds.notes ?? "")
    setFeedback(`Editando pack digital «${ds.packName}».`)
  }

  function resetDigitalServiceForm() {
    setEditingDigitalServiceId(null)
    setPackCustomName("")
    setPackNotes("")
  }

  const landingUrl = snapshot.urls?.landingUrl || FLAMENCO_LANDING_URL
  const crmUrl = snapshot.urls?.crmUrl || FLAMENCO_CRM_URL

  const landingHostname = (() => {
    try {
      return new URL(landingUrl).hostname
    } catch {
      return landingUrl
    }
  })()

  const crmHostname = (() => {
    try {
      return new URL(crmUrl).hostname
    } catch {
      return crmUrl
    }
  })()

  return (
    <div className="space-y-6">
      {/* Cabecera e Identidad Unificada */}
      <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-rose-50/60 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-amber-700 text-white hover:bg-amber-800">
                {landingHostname} · CRM + Landing + Agenda Unificada
              </Badge>
              <Badge variant="outline" className="border-amber-300 bg-white text-amber-900">
                5 Canales de Reserva: Landing · WhatsApp ({snapshot.whatsappGateway.provider.toUpperCase()}) · Telegram · VAPI · Email
              </Badge>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-stone-900">
              Centro de Promoción Artística, Mantenimientos Maestros y Servicios en Agenda
            </h2>
            <p className="text-sm text-stone-600">
              Cualquier alta, baja o modificación en los maestros o en los servicios/conciertos actualiza automáticamente la Agenda, la Landing Web y el Agente Único de Reservas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={landingUrl} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" className="gap-1.5 bg-white">
                <Globe className="size-4 text-amber-700" />
                Landing ({landingHostname})
              </Button>
            </a>
            <a href={crmUrl} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" className="gap-1.5 bg-white">
                <Sparkles className="size-4 text-amber-900" />
                CRM ({crmHostname})
              </Button>
            </a>
            <Link href="/agenda">
              <Button variant="outline" size="sm" className="gap-1.5 bg-white">
                <CalendarCheck2 className="size-4 text-amber-700" />
                Ver en Agenda ({snapshot.catalogServices.length} servicios)
              </Button>
            </Link>
            <a href="/api/widget/services" target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" className="gap-1.5 bg-white">
                <ExternalLink className="size-4 text-emerald-700" />
                API Landing (/api/widget/services)
              </Button>
            </a>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium text-emerald-800 underline"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      {/* ─── NIVEL 1: LOS 6 BOTONES PRINCIPALES AGRUPADOS (a - f) ─── */}
      <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
        <button
          type="button"
          onClick={() => setMainSection("a_correo")}
          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
            mainSection === "a_correo"
              ? "border-amber-700 bg-amber-900 text-white shadow-sm"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold uppercase">
              a · Correo
            </span>
            <Mail className="size-4 shrink-0 opacity-80" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-bold leading-snug">Opción Correo</p>
            <p className="mt-0.5 text-[11px] opacity-80">
              Hostinger IMAP/SMTP + IA Auto-Reservas
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMainSection("b_mantenimientos")}
          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
            mainSection === "b_mantenimientos"
              ? "border-amber-700 bg-amber-900 text-white shadow-sm"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold uppercase">
              b · Maestros
            </span>
            <Settings2 className="size-4 shrink-0 opacity-80" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-bold leading-snug">Mantenimientos (ABM)</p>
            <p className="mt-0.5 text-[11px] opacity-80">
              Intérpretes+Vídeos, Rep., Salas, Servicios
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMainSection("c_conciertos")}
          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
            mainSection === "c_conciertos"
              ? "border-amber-700 bg-amber-900 text-white shadow-sm"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold uppercase">
              c · Eventos
            </span>
            <CalendarCheck2 className="size-4 shrink-0 opacity-80" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-bold leading-snug">
              Conciertos y Eventos ({snapshot.concerts.length})
            </p>
            <p className="mt-0.5 text-[11px] opacity-80">
              Reservas provisionales, quórum y contratos
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMainSection("d_simulador")}
          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
            mainSection === "d_simulador"
              ? "border-amber-700 bg-amber-900 text-white shadow-sm"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold uppercase">
              d · Ofertas
            </span>
            <Send className="size-4 shrink-0 opacity-80" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-bold leading-snug">Simulador de Ofertas</p>
            <p className="mt-0.5 text-[11px] opacity-80">
              Genera propuesta con vídeos → Envíos
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMainSection("e_captar_web")}
          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
            mainSection === "e_captar_web"
              ? "border-amber-700 bg-amber-900 text-white shadow-sm"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold uppercase">
              e · Captación
            </span>
            <Globe className="size-4 shrink-0 opacity-80" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-bold leading-snug">Captar Salas / Artistas Web</p>
            <p className="mt-0.5 text-[11px] opacity-80">
              Extrae ficha de URL para enviar oferta
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMainSection("f_servicios_artistas")}
          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
            mainSection === "f_servicios_artistas"
              ? "border-amber-700 bg-amber-900 text-white shadow-sm"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold uppercase">
              f · Packs 360º
            </span>
            <Sparkles className="size-4 shrink-0 opacity-80" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-bold leading-snug">
              Servicios Digitales a Artistas ({snapshot.digitalServices.length})
            </p>
            <p className="mt-0.5 text-[11px] opacity-80">
              Landing + IA + Redes + 9 Vídeos
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMainSection("g_buscar_clientes")}
          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
            mainSection === "g_buscar_clientes"
              ? "border-amber-700 bg-amber-900 text-white shadow-sm"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold uppercase">
              g · Buscar Clientes
            </span>
            <Search className="size-4 shrink-0 opacity-80" />
          </div>
          <div className="mt-2">
            <p className="text-sm font-bold leading-snug">Asistente de Buscar Clientes</p>
            <p className="mt-0.5 text-[11px] opacity-80">
              Salas, Artistas y Festivales
            </p>
          </div>
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
          SECCIÓN a) OPCIÓN CORREO (Buzón Hostinger + Evaluador IA de Reservas por Correo como en crm_salvadora)
      ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */}
      {mainSection === "a_correo" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border bg-white p-5 shadow-xs lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge className="bg-blue-700 text-white">a.1 · Buzón Oficial Hostinger</Badge>
                <h3 className="mt-1 text-base font-bold text-stone-900">
                  {snapshot.hostingerMailbox.emailAddress}
                </h3>
              </div>
              <Badge
                className={
                  snapshot.hostingerMailbox.status === "connected"
                    ? "bg-emerald-600 text-white"
                    : "bg-amber-600 text-white"
                }
              >
                {snapshot.hostingerMailbox.status === "connected"
                  ? "IMAP/SMTP Conectado"
                  : "Listo para activar con contraseña"}
              </Badge>
            </div>

            <div className="rounded-lg border bg-stone-50 p-3 text-xs text-stone-700 space-y-1">
              <p>
                <strong>Dominio:</strong> {snapshot.hostingerMailbox.domain} (
                {snapshot.hostingerMailbox.websiteUrl})
              </p>
              <p>
                <strong>Entrada IMAP:</strong> {snapshot.hostingerMailbox.imapHost}:
                {snapshot.hostingerMailbox.imapPort} ({snapshot.hostingerMailbox.imapSecurity})
              </p>
              <p>
                <strong>Salida SMTP:</strong> {snapshot.hostingerMailbox.smtpHost}:
                {snapshot.hostingerMailbox.smtpPort} ({snapshot.hostingerMailbox.smtpSecurity})
              </p>
            </div>

            <div className="space-y-2">
              <Label>Contraseña del buzón Hostinger (se guarda cifrada en el servidor)</Label>
              <div className="flex flex-wrap gap-2">
                <Input
                  type="password"
                  value={hostingerPassword}
                  onChange={(e) => setHostingerPassword(e.target.value)}
                  placeholder="Contraseña de soniqueteflamenco@soniqueteflamenco.com"
                  className="max-w-xs bg-white text-sm"
                />
                <Button
                  size="sm"
                  disabled={!canManage || isPending || hostingerPassword.trim().length < 4}
                  onClick={() => {
                    startTransition(async () => {
                      const res = await configureHostingerEmailAction({
                        password: hostingerPassword,
                      })
                      setHostingerPassword("")
                      setFeedback(
                        `Buzón ${res.emailAddress} conectado en IMAP (${res.imapHost}:${res.imapPort}) y SMTP (${res.smtpHost}:${res.smtpPort}).`,
                      )
                      router.refresh()
                    })
                  }}
                >
                  Guardar y Activar Buzón
                </Button>
                <Link href="/canales/correo">
                  <Button size="sm" variant="outline" className="gap-1">
                    Abrir Canal Correo
                    <ExternalLink className="size-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* Evaluador IA de Diálogo por Email (como en crm_salvadora) */}
          <div className="space-y-4 rounded-xl border bg-white p-5 shadow-xs lg:col-span-6">
            <div>
              <Badge className="bg-amber-700 text-white">
                a.2 · Evaluador IA de Reservas por Correo (Estilo Salvadora)
              </Badge>
              <h3 className="mt-1 text-base font-bold text-stone-900">
                Clasificación Automática: AUTO_BOOKING · AUTO_INFO · HUMAN_HANDOFF
              </h3>
              <p className="text-xs text-stone-500">
                Cuando entra un correo en {snapshot.hostingerMailbox.emailAddress} o desde el formulario de la Landing, el Agente Único evalúa si contiene solicitud de reserva para registrarla en la Agenda y contestar al instante.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Nombre del remitente</Label>
                <Input
                  value={emailSimSenderName}
                  onChange={(e) => setEmailSimSenderName(e.target.value)}
                />
              </div>
              <div>
                <Label>Correo del remitente</Label>
                <Input
                  value={emailSimSenderEmail}
                  onChange={(e) => setEmailSimSenderEmail(e.target.value)}
                />
              </div>
              <div>
                <Label>Teléfono (para aviso SMS/WhatsApp)</Label>
                <Input
                  value={emailSimSenderPhone}
                  onChange={(e) => setEmailSimSenderPhone(e.target.value)}
                />
              </div>
              <div>
                <Label>Plazas solicitadas</Label>
                <Input
                  type="number"
                  value={emailSimSeats}
                  onChange={(e) => setEmailSimSeats(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Asunto del correo</Label>
                <Input
                  value={emailSimSubject}
                  onChange={(e) => setEmailSimSubject(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Cuerpo del correo recibido</Label>
                <Textarea
                  rows={2}
                  value={emailSimBody}
                  onChange={(e) => setEmailSimBody(e.target.value)}
                />
              </div>
            </div>

            <Button
              disabled={!canManage || isPending}
              className="w-full bg-amber-800 hover:bg-amber-900"
              onClick={() => {
                startTransition(async () => {
                  const res = await evaluateEmailAutoBookingAction({
                    senderName: emailSimSenderName,
                    senderEmail: emailSimSenderEmail,
                    senderPhone: emailSimSenderPhone,
                    subject: emailSimSubject,
                    body: emailSimBody,
                    seats: Number(emailSimSeats) || 2,
                    concertId: snapshot.concerts[0]?.id,
                  })
                  setEmailSimResult(res)
                  setFeedback(`Correo procesado con decisión: ${res.decision}.`)
                  router.refresh()
                })
              }}
            >
              Probar Evaluador IA y Registrar Reserva desde Email
            </Button>

            {emailSimResult && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-950">Decisión del Agente Único:</span>
                  <Badge className="bg-emerald-700 text-white">{emailSimResult.decision}</Badge>
                </div>
                <p className="text-stone-700">{emailSimResult.summary}</p>
                <div className="rounded border bg-white p-2 text-stone-800">
                  <strong>Respuesta automática enviada:</strong> {emailSimResult.autoReplyPreview}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
          SECCIÓN b) MANTENIMIENTOS (Sub-barra de botones con Búsqueda + Alta + Baja + Modificación)
      ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */}
      {mainSection === "b_mantenimientos" && (
        <div className="space-y-5">
          {/* Sub-botones de Mantenimientos */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-stone-100/80 p-2">
            <button
              type="button"
              onClick={() => setMaintSubTab("interpretes_videos")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                maintSubTab === "interpretes_videos"
                  ? "bg-amber-800 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              <Music className="size-3.5" />
              1. Intérpretes + Pack de Vídeos ({snapshot.artists.length} / {snapshot.mediaAssets.length})
            </button>

            <button
              type="button"
              onClick={() => setMaintSubTab("representantes")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                maintSubTab === "representantes"
                  ? "bg-amber-800 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              <UserCheck className="size-3.5" />
              2. Representantes ({snapshot.representatives.length})
            </button>

            <button
              type="button"
              onClick={() => setMaintSubTab("salas_ateneos")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                maintSubTab === "salas_ateneos"
                  ? "bg-amber-800 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              <Building2 className="size-3.5" />
              3. Salas, Ateneos y Admón. ({snapshot.venues.length})
            </button>

            <button
              type="button"
              onClick={() => setMaintSubTab("servicios_agenda")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                maintSubTab === "servicios_agenda"
                  ? "bg-amber-800 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              <CalendarCheck2 className="size-3.5" />
              4. Servicios y Actividades en Agenda ({snapshot.catalogServices.length})
            </button>

            <button
              type="button"
              onClick={() => setMaintSubTab("servicios_digitales_y_pasarela")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                maintSubTab === "servicios_digitales_y_pasarela"
                  ? "bg-amber-800 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              <Bot className="size-3.5" />
              5. Catálogo Digital, Agente Único y WhatsApp ({snapshot.whatsappGateway.provider.toUpperCase()})
            </button>
          </div>

          {/* ─── SUB-PESTAÑA b.1: INTÉRPRETES (Diseño limpio: Buscar, Limpiar, Altas, Edición y Borrado) ─── */}
          {maintSubTab === "interpretes_videos" && (
            <div className="space-y-4">
              <SearchToolbar
                value={searchArtists}
                onChange={setSearchArtists}
                onSearch={handleSearchArtists}
                onClear={handleClearArtists}
                canClear={searchArtists.length > 0 || appliedArtistSearch !== null}
                placeholder="Buscar intérprete por nombre, disciplina, palo o ciudad..."
                countLabel={
                  appliedArtistSearch === null
                    ? `0 de ${snapshot.artists.length} intérpretes`
                    : `${filteredArtists.length} de ${snapshot.artists.length} intérpretes`
                }
                actionSlot={
                  <Button
                    type="button"
                    size="sm"
                    disabled={!canManage}
                    onClick={openNewArtistModal}
                    className="bg-amber-800 text-white hover:bg-amber-900"
                  >
                    <Plus className="size-4" />
                    Nuevo Intérprete
                  </Button>
                }
              />

              {appliedArtistSearch === null ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  Escribe un texto (por ejemplo nombre, disciplina, palo o ciudad) y pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> para desplegar los resultados, o pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> con el campo vacío para ver todos los intérpretes.
                </div>
              ) : filteredArtists.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  <p>
                    No se encontraron intérpretes que coincidan con{" "}
                    <strong className="text-stone-900">«{appliedArtistSearch.trim()}»</strong>.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleClearArtists}
                    className="mt-3"
                  >
                    Limpiar búsqueda
                  </Button>
                </div>
              ) : null}

              <div className="space-y-3">

                  {filteredArtists.map((artist) => {
                    const rep = snapshot.representatives.find((r) => r.id === artist.representativeId)
                    const mediaList = snapshot.mediaAssets.filter((m) => m.artistId === artist.id)
                    const webDetails = (snapshot.webMediaDetails ?? []).filter((d) => d.artistId === artist.id)
                    const monthFeatures = (snapshot.artistMonthFeatures ?? []).filter(
                      (f) => f.artistId === artist.id,
                    )
                    const isExpanded = expandedArtistIdForVideos === artist.id
                    const isDetailsExpanded = expandedArtistIdForDetails === artist.id
                    const isMonthFeaturesExpanded = expandedArtistIdForMonthFeatures === artist.id

                    return (
                      <div
                        key={artist.id}
                        className={`rounded-xl border bg-white p-5 shadow-xs transition ${
                          editingArtistId === artist.id ? "ring-2 ring-amber-600" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3.5">
                            {artist.imagenprincipal ? (
                              <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border bg-stone-100 shadow-xs">
                                <img
                                  src={artist.imagenprincipal}
                                  alt={artist.artisticName}
                                  className="size-full object-cover"
                                />
                                {artist.mimeType === ".mp4" && (
                                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                    <PlayCircle className="size-6 text-white drop-shadow-md" />
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800">
                                <Guitar className="size-7 opacity-60" />
                              </div>
                            )}

                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-stone-900">
                                  {artist.artisticName}
                                </h3>
                                <Badge className="bg-amber-100 text-amber-900">
                                  {ARTIST_DISCIPLINE_LABELS[artist.discipline as ArtistDiscipline] ??
                                    artist.discipline}
                                </Badge>
                                <Badge variant="outline">
                                  Caché: {artist.baseCacheEur} € (mín. {artist.minCacheEur} €)
                                </Badge>
                                {artist.mimeType && (
                                  <Badge variant="secondary" className="text-[10px] font-mono">
                                    {artist.mimeType}
                                  </Badge>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-stone-500">
                                {[
                                  artist.streetAddress,
                                  artist.postalCode,
                                  artist.city,
                                  `${artist.countryName || getCountryNameByCode(artist.countryCode)} (${artist.countryCode || "ES"})`,
                                ]
                                  .filter(Boolean)
                                  .join(", ")}{" "}
                                · {artist.email || "Sin email"} ·{" "}
                                {artist.phone || "Sin teléfono"}
                                {rep ? ` · Rep.: ${rep.fullName}` : ""}
                                {artist.patreal ? ` · Path real: ${artist.patreal}` : ""}
                              </p>

                              {/* Redes sociales y presencia web */}
                              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-stone-600">
                                {artist.websiteUrl && (
                                  <a
                                    href={artist.websiteUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:bg-stone-200 hover:text-amber-800"
                                  >
                                    <Globe className="size-3" /> Web
                                  </a>
                                )}
                                {artist.landingsoniquetecom && (
                                  <a
                                    href={artist.landingsoniquetecom}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                                  >
                                    <ExternalLink className="size-3" /> Landing Soniquete
                                  </a>
                                )}
                                {(artist.instagramUrl || artist.instagramHandle) && (
                                  <a
                                    href={artist.instagramUrl || `https://instagram.com/${artist.instagramHandle?.replace("@", "")}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded bg-pink-50 px-2 py-0.5 text-[11px] font-medium text-pink-700 hover:bg-pink-100"
                                  >
                                    <ExternalLink className="size-3" /> Instagram
                                  </a>
                                )}
                                {artist.facebookUrl && (
                                  <a
                                    href={artist.facebookUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                                  >
                                    <ExternalLink className="size-3" /> Facebook
                                  </a>
                                )}
                                {artist.telegramUrl && (
                                  <a
                                    href={artist.telegramUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100"
                                  >
                                    <Send className="size-3" /> Telegram
                                  </a>
                                )}
                                {artist.tiktokUrl && (
                                  <a
                                    href={artist.tiktokUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-stone-800 hover:bg-neutral-200"
                                  >
                                    <ExternalLink className="size-3" /> TikTok
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Botones de Acción ABM: Editar, Vídeos, Detalle Web, Borrar */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 gap-1 text-xs"
                              onClick={() => loadArtistForEdit(artist)}
                            >
                              <Edit3 className="size-3.5" />
                              Modificar
                            </Button>
                            <Button
                              size="sm"
                              variant={isDetailsExpanded ? "default" : "outline"}
                              className="h-8 gap-1 text-xs"
                              onClick={() =>
                                setExpandedArtistIdForDetails(isDetailsExpanded ? null : artist.id)
                              }
                            >
                              <Layers className="size-3.5" />
                              Material Web ({webDetails.length})
                            </Button>
                            <Button
                              size="sm"
                              variant={isMonthFeaturesExpanded ? "default" : "outline"}
                              className="h-8 gap-1 text-xs"
                              onClick={() =>
                                setExpandedArtistIdForMonthFeatures(
                                  isMonthFeaturesExpanded ? null : artist.id,
                                )
                              }
                            >
                              <Sparkles className="size-3.5" />
                              Artista del Mes ({monthFeatures.length})
                            </Button>
                            <Button
                              size="sm"
                              variant={isExpanded ? "default" : "outline"}
                              className="h-8 gap-1 text-xs"
                              onClick={() =>
                                setExpandedArtistIdForVideos(isExpanded ? null : artist.id)
                              }
                            >
                              <Video className="size-3.5" />
                              Pack 12 Vídeos ({mediaList.length})
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!canManage || isPending}
                              className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                              onClick={() => {
                                const artistMedia = snapshot.mediaAssets.filter((m) => m.artistId === artist.id)
                                const artistConcerts = snapshot.concerts.filter((c) => c.artistId === artist.id)
                                const artistDigital = snapshot.digitalServices.filter((ds) => ds.artistId === artist.id)
                                const artistServices = snapshot.catalogServices.filter((s) => s.artistId === artist.id)

                                setDeletionConfirm({
                                  title: "¿Confirmar baja del intérprete?",
                                  entityName: artist.artisticName,
                                  description: "Se eliminará el registro maestro del intérprete. Para evitar registros huérfanos, el sistema limpiará en cascada todas sus relaciones master-detail:",
                                  warnings: [
                                    artistMedia.length > 0
                                      ? `Se eliminarán definitivamente sus ${artistMedia.length} vídeos y piezas multimedia del dossier (sin dejar vídeos huérfanos).`
                                      : "No tiene vídeos ni piezas multimedia en su dossier.",
                                    artistConcerts.length > 0
                                      ? `Se cancelarán y eliminarán ${artistConcerts.length} conciertos/eventos y sus reservas provisionales asociadas.`
                                      : "No tiene conciertos programados.",
                                    artistDigital.length > 0
                                      ? `Se cancelarán ${artistDigital.length} packs de servicios digitales a artistas.`
                                      : "No tiene packs digitales contratados.",
                                    artistServices.length > 0
                                      ? `Se eliminarán ${artistServices.length} servicios de catálogo y agenda asociados.`
                                      : "No tiene servicios directos en agenda.",
                                  ],
                                  onConfirm: async () => {
                                    await deleteArtistAction(artist.id)
                                    if (editingArtistId === artist.id) resetArtistForm()
                                    setFeedback(`Intérprete «${artist.artisticName}» y sus piezas dependientes eliminados correctamente.`)
                                    router.refresh()
                                  },
                                })
                              }}
                            >
                              <Trash2 className="size-3.5" />
                              Baja
                            </Button>
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-700">
                          <span>
                            <Guitar className="mr-1 inline size-3.5 text-amber-700" />
                            <strong>Guitarrista:</strong> {artist.leadGuitarist || "A definir"}
                          </span>
                          <span>·</span>
                          <span>
                            <strong>Formación:</strong> {artist.groupFormation}
                          </span>
                          {Array.isArray(artist.styles) && artist.styles.length > 0 && (
                            <>
                              <span>·</span>
                              <span>
                                <strong>Palos:</strong> {artist.styles.join(", ")}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Desplegable Master / Detail: Artista del Mes (Año, Mes, URL Landing) */}
                        {isMonthFeaturesExpanded && (
                          <div className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-amber-950">
                                  Artista del Mes (Master / Detail) · {artist.artisticName}
                                </p>
                                <p className="text-[11px] text-amber-800">
                                  Histórico de meses/años en los que el intérprete es Artista del Mes y su landing dedicada
                                </p>
                              </div>
                              <Button
                                size="sm"
                                className="h-7 text-xs bg-amber-800 hover:bg-amber-900 text-white"
                                disabled={!canManage}
                                onClick={() => {
                                  resetMonthFeatureForm(artist.id)
                                  setIsMonthFeatureModalOpen(true)
                                }}
                              >
                                <Plus className="size-3 mr-1" />
                                Añadir Mes/Año
                              </Button>
                            </div>

                            {monthFeatures.length === 0 ? (
                              <div className="rounded-lg border border-dashed border-amber-200 bg-white p-4 text-center text-xs text-stone-500">
                                Este intérprete aún no tiene registros de Artista del Mes. Pulsa en «Añadir Mes/Año» para crear uno.
                              </div>
                            ) : (
                              <div className="grid gap-2 sm:grid-cols-2">
                                {monthFeatures.map((mf) => (
                                  <div
                                    key={mf.id}
                                    className="flex items-center justify-between gap-2 rounded-lg border bg-white p-3 text-xs shadow-2xs"
                                  >
                                    <div className="min-w-0 space-y-1">
                                      <div className="flex items-center gap-1.5">
                                        <Badge className="bg-amber-100 text-amber-900 text-[10px]">
                                          {mf.month}/{mf.year}
                                        </Badge>
                                        <a
                                          href={mf.urllandingartistames}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="truncate font-medium text-sky-700 hover:underline"
                                          title={mf.urllandingartistames}
                                        >
                                          {mf.textolandingartistames || "Landing 1"}
                                        </a>
                                        {mf.urllandingartistames2 && (
                                          <a
                                            href={mf.urllandingartistames2}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="truncate font-medium text-sky-700 hover:underline"
                                            title={mf.urllandingartistames2}
                                          >
                                            · {mf.textolandingartistames2 || "Landing 2"}
                                          </a>
                                        )}
                                        {mf.urllandingartistames3 && (
                                          <a
                                            href={mf.urllandingartistames3}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="truncate font-medium text-sky-700 hover:underline"
                                            title={mf.urllandingartistames3}
                                          >
                                            · {mf.textolandingartistames3 || "Landing 3"}
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-6 px-2 text-[11px]"
                                        onClick={() => loadMonthFeatureForEdit(mf)}
                                      >
                                        Editar
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-6 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                                        disabled={!canManage || isPending}
                                        onClick={() => {
                                          startTransition(async () => {
                                            await deleteArtistMonthFeatureAction(mf.id)
                                            setFeedback(`Registro Artista del Mes (${mf.month}/${mf.year}) eliminado.`)
                                            router.refresh()
                                          })
                                        }}
                                      >
                                        Borrar
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Desplegable Master / Detail: Material Multimedia para Web */}
                        {isDetailsExpanded && (
                          <div className="mt-4 space-y-3 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-sky-950">
                                  Material Multimedia Web (Master / Detail) · {artist.artisticName}
                                </p>
                                <p className="text-[11px] text-sky-800">
                                  Material publicado en la web ({landingUrl}) para valoración del cliente
                                </p>
                              </div>
                              <Button
                                size="sm"
                                className="h-7 text-xs bg-sky-800 hover:bg-sky-900 text-white"
                                onClick={() => {
                                  resetDetailForm(artist.id)
                                  setIsDetailModalOpen(true)
                                }}
                              >
                                <Plus className="size-3 mr-1" />
                                Añadir Detalle Multimedia
                              </Button>
                            </div>

                            {webDetails.length === 0 ? (
                              <div className="rounded-lg border border-dashed border-sky-200 bg-white p-4 text-center text-xs text-stone-500">
                                Este intérprete aún no tiene piezas en la relación de detalle multimedia para la web. Pulsa en «Añadir Detalle Multimedia» para registrar una.
                              </div>
                            ) : (
                              <div className="grid gap-2 sm:grid-cols-2">
                                {webDetails.map((detail) => (
                                  <div
                                    key={detail.id}
                                    className={`flex flex-col justify-between rounded-lg border bg-white p-3 text-xs shadow-2xs ${
                                      editingDetailId === detail.id ? "ring-2 ring-sky-600" : ""
                                    }`}
                                  >
                                    <div>
                                      <div className="flex items-center justify-between gap-1">
                                        <div className="flex flex-wrap items-center gap-1">
                                          {detail.tipoMime === "youtube" || extractYouTubeVideoId(detail.path) ? (
                                            <Badge className="bg-red-100 text-red-800 border-red-200 text-[10px] font-medium">
                                              YouTube
                                            </Badge>
                                          ) : detail.tipoMime === "tiktok" || detail.path.includes("tiktok") ? (
                                            <Badge className="bg-stone-900 text-white border-stone-800 text-[10px] font-medium">
                                              TikTok
                                            </Badge>
                                          ) : detail.tipoMime === ".mp4" ? (
                                            <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-[10px] font-medium">
                                              Vídeo .MP4
                                            </Badge>
                                          ) : (
                                            <Badge variant="outline" className="text-[10px] font-mono font-bold uppercase">
                                              {detail.tipoMime}
                                            </Badge>
                                          )}
                                          {detail.pertenecePack && (
                                            <Badge className="bg-amber-100 text-amber-900 text-[10px]">
                                              En Pack
                                            </Badge>
                                          )}
                                          {detail.visibleWeb ? (
                                            <Badge className="bg-emerald-100 text-emerald-900 text-[10px]">
                                              Visible Web
                                            </Badge>
                                          ) : (
                                            <Badge variant="secondary" className="text-[10px]">
                                              Oculto
                                            </Badge>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => loadDetailForEdit(detail)}
                                            className="rounded px-1.5 py-0.5 text-[11px] font-medium text-sky-800 hover:bg-sky-50"
                                          >
                                            Editar
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setDeletionConfirm({
                                                title: "¿Eliminar detalle multimedia?",
                                                entityName: detail.textoMostrar || detail.path,
                                                description: `Se eliminará este recurso de la ficha de ${artist.artisticName}:`,
                                                warnings: [
                                                  `Tipo: ${detail.tipoMime}`,
                                                  `Path: ${detail.path}`,
                                                  `Tooltip: ${detail.tooltip || "Sin tooltip"}`,
                                                ],
                                                onConfirm: async () => {
                                                  await deleteArtistWebMediaDetailAction(detail.id)
                                                  setFeedback("Detalle multimedia eliminado.")
                                                  router.refresh()
                                                },
                                              })
                                            }}
                                            className="rounded px-1.5 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                                          >
                                            Borrar
                                          </button>
                                        </div>
                                      </div>

                                      {extractYouTubeVideoId(detail.path) && (
                                        <div className="mt-2 flex items-start gap-2.5">
                                          <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded border bg-stone-100 shadow-2xs">
                                            <img
                                              src={`https://img.youtube.com/vi/${extractYouTubeVideoId(detail.path)}/hqdefault.jpg`}
                                              alt="Miniatura YouTube"
                                              className="size-full object-cover"
                                            />
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                              <PlayCircle className="size-4 text-white drop-shadow" />
                                            </div>
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <p className="font-semibold text-stone-900 line-clamp-1">{detail.textoMostrar || "Vídeo de YouTube"}</p>
                                            <p className="truncate text-[11px] text-stone-500 font-mono">{detail.path}</p>
                                          </div>
                                        </div>
                                      )}

                                      <div
                                        className="mt-2 text-xs font-semibold text-stone-900 prose prose-xs max-w-none break-words whitespace-pre-wrap"
                                        dangerouslySetInnerHTML={{
                                          __html: detail.textoMostrar || "<i>Pieza sin texto</i>",
                                        }}
                                      />
                                      {detail.tooltip && (
                                        <div className="mt-1.5 rounded-md border border-stone-200 bg-stone-50 p-2">
                                          <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-stone-500">
                                            Tooltip descriptivo:
                                          </span>
                                          <div
                                            className="text-[11px] text-stone-600 prose prose-xs max-w-none break-words whitespace-pre-wrap"
                                            dangerouslySetInnerHTML={{
                                              __html: detail.tooltip,
                                            }}
                                          />
                                        </div>
                                      )}
                                      <p className="mt-1 font-mono text-[11px] text-stone-600 truncate" title={detail.path}>
                                        Path: {detail.path}
                                      </p>
                                    </div>

                                    <div className="mt-2.5 pt-2 border-t flex items-center justify-between text-[11px] text-stone-400">
                                      <span>Orden: {detail.orden}</span>
                                      {detail.path.startsWith("http") && (
                                        <a
                                          href={detail.path}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                                        >
                                          <PlayCircle className="size-3.5" />
                                          {detail.tipoMime === "youtube" || extractYouTubeVideoId(detail.path)
                                            ? "Ver en YouTube"
                                            : detail.tipoMime === "tiktok" || detail.path.includes("tiktok")
                                              ? "Ver en TikTok"
                                              : detail.tipoMime === ".mp4"
                                                ? "Ver vídeo"
                                                : "Abrir"}
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Desplegable de Vídeos del Intérprete con ABM de cada pieza */}
                        {isExpanded && (
                          <div className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-bold text-amber-950">
                                Pack de 9 Vídeos (.mp4), Flyers, Portadas y YouTube de {artist.artisticName}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  size="sm"
                                  className="h-7 text-xs bg-amber-800 hover:bg-amber-900 text-white"
                                  disabled={!canManage}
                                  onClick={() => {
                                    resetMediaForm()
                                    setSelectedArtistIdForMedia(artist.id)
                                    setIsMediaModalOpen(true)
                                  }}
                                >
                                  <Plus className="size-3 mr-1" />
                                  Añadir Pieza
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs bg-white"
                                  disabled={!canManage || isPending}
                                  onClick={() => {
                                    startTransition(async () => {
                                      const res = await generateFullMediaPackServerAction({
                                        artistId: artist.id,
                                        subjectName: artist.artisticName,
                                      })
                                      setFeedback(
                                        `Generadas ${res.countCreated} piezas para ${artist.artisticName}.`,
                                      )
                                      router.refresh()
                                    })
                                  }}
                                >
                                  Regenerar Pack 12 Piezas
                                </Button>
                              </div>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-2">
                              {mediaList.map((m) => (
                                <div
                                  key={m.id}
                                  className="flex flex-col justify-between rounded-lg border bg-white p-2.5 text-xs"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <Badge variant="outline" className="text-[10px]">
                                          {m.pieceCode}
                                        </Badge>
                                        {m.sourcePlatform === "youtube" && (
                                          <Badge className="bg-red-100 text-red-800 border-red-200 text-[10px] font-medium">
                                            YouTube
                                          </Badge>
                                        )}
                                        {m.sourcePlatform === "tiktok" && (
                                          <Badge className="bg-stone-900 text-white border-stone-800 text-[10px] font-medium">
                                            TikTok
                                          </Badge>
                                        )}
                                        {m.sourcePlatform === "vimeo" && (
                                          <Badge className="bg-sky-100 text-sky-800 border-sky-200 text-[10px] font-medium">
                                            Vimeo
                                          </Badge>
                                        )}
                                        {m.sourcePlatform === "instagram" && (
                                          <Badge className="bg-pink-100 text-pink-800 border-pink-200 text-[10px] font-medium">
                                            Instagram
                                          </Badge>
                                        )}
                                        {m.sourcePlatform === "plataforma" && (
                                          <Badge variant="secondary" className="text-[10px]">
                                            Plataforma
                                          </Badge>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => loadMediaForEdit(m)}
                                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-50"
                                        >
                                          Editar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setDeletionConfirm({
                                              title: "¿Confirmar borrado de la pieza multimedia?",
                                              entityName: m.title,
                                              description: "La pieza de vídeo o material gráfico se eliminará permanentemente del pack del artista y del catálogo:",
                                              warnings: [
                                                `Tipo de pieza: ${m.pieceCode} · Formato: ${m.formatLabel}`,
                                                `URL / Archivo: ${m.fileUrl}`,
                                                "Dejará de estar disponible para el dossier del artista y la landing web.",
                                              ],
                                              onConfirm: async () => {
                                                await deleteMediaAssetAction(m.id)
                                                setFeedback(`Pieza «${m.title}» eliminada.`)
                                                router.refresh()
                                              },
                                            })
                                          }}
                                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                                        >
                                          Borrar
                                        </button>
                                      </div>
                                    </div>

                                    <div className="mt-2 flex items-start gap-2.5">
                                      {(m.thumbnailUrl || m.youtubeVideoId) && (
                                        <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded border bg-stone-100 shadow-2xs">
                                          <img
                                            src={m.thumbnailUrl || (m.youtubeVideoId ? `https://img.youtube.com/vi/${m.youtubeVideoId}/hqdefault.jpg` : "")}
                                            alt={m.title}
                                            className="size-full object-cover"
                                          />
                                          {m.sourcePlatform === "youtube" && (
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                              <PlayCircle className="size-4 text-white drop-shadow" />
                                            </div>
                                          )}
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-stone-900 line-clamp-1">{m.title}</p>
                                        <p className="truncate text-[11px] text-stone-500 font-mono">{m.fileUrl}</p>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="mt-2 flex items-center justify-between border-t pt-2">
                                    <span className="text-[10px] text-stone-500">{m.formatLabel}</span>
                                    <a
                                      href={m.fileUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline text-[11px]"
                                    >
                                      <PlayCircle className="size-3.5" />
                                      {m.sourcePlatform === "youtube"
                                        ? "Ver en YouTube"
                                        : m.sourcePlatform === "tiktok"
                                          ? "Ver en TikTok"
                                          : m.sourcePlatform === "instagram"
                                            ? "Ver en Instagram"
                                            : m.sourcePlatform === "vimeo"
                                              ? "Ver en Vimeo"
                                              : "Abrir"}
                                    </a>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

              {/* Modal de Alta / Modificación de Intérprete */}
              <Dialog
                open={isArtistModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetArtistForm()
                  else setIsArtistModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-2xl sm:p-6 lg:max-w-4xl xl:max-w-5xl">
                  <DialogHeader>
                    <DialogTitle>
                      {editingArtistId ? "Modificar Intérprete" : "Alta de Nuevo Intérprete"}
                    </DialogTitle>
                    <DialogDescription>
                      Completa los datos del intérprete. Al guardar se actualizará el catálogo de Promoción Artística.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3">

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <Label>Nombre artístico *</Label>
                        <Input
                          value={artisticName}
                          onChange={(e) => setArtisticName(e.target.value)}
                          placeholder="Ej. Rocío «La Jerezana»"
                        />
                      </div>
                      <div>
                        <Label>Disciplina</Label>
                        <select
                          className="w-full rounded-md border px-3 py-2 text-sm"
                          value={discipline}
                          onChange={(e) => setDiscipline(e.target.value as ArtistDiscipline)}
                        >
                          {Object.entries(ARTIST_DISCIPLINE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>Representante asignado</Label>
                        <select
                          className="w-full rounded-md border px-3 py-2 text-sm"
                          value={artistRepId}
                          onChange={(e) => setArtistRepId(e.target.value)}
                        >
                          <option value="">Sin representante fijo</option>
                          {snapshot.representatives.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.fullName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>Caché base (€)</Label>
                        <Input
                          type="number"
                          value={baseCacheEur}
                          onChange={(e) => setBaseCacheEur(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Caché mínimo (€)</Label>
                        <Input
                          type="number"
                          value={minCacheEur}
                          onChange={(e) => setMinCacheEur(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Guitarrista titular</Label>
                        <Input
                          value={leadGuitarist}
                          onChange={(e) => setLeadGuitarist(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>País normalizado (ISO)</Label>
                        <select
                          className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                          value={artistCountryCode}
                          onChange={(e) => {
                            const code = e.target.value
                            setArtistCountryCode(code)
                            setArtistCountryName(getCountryNameByCode(code))
                          }}
                        >
                          {NORMALIZED_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} — {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>País (descripción)</Label>
                        <Input
                          value={artistCountryName}
                          onChange={(e) => setArtistCountryName(e.target.value)}
                          placeholder="España"
                        />
                      </div>
                      <div>
                        <Label>Ciudad</Label>
                        <Input
                          value={artistCity}
                          onChange={(e) => setArtistCity(e.target.value)}
                          placeholder="Madrid"
                        />
                      </div>
                      <div>
                        <Label>Calle y número</Label>
                        <Input
                          value={artistStreetAddress}
                          onChange={(e) => setArtistStreetAddress(e.target.value)}
                          placeholder="Ej. Calle de Alcalá, 42, 2º"
                        />
                      </div>
                      <div>
                        <Label>Código postal</Label>
                        <Input
                          value={artistPostalCode}
                          onChange={(e) => setArtistPostalCode(e.target.value)}
                          maxLength={20}
                          placeholder="Ej. 28014"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label>Formación del grupo</Label>
                        <Input
                          value={groupFormation}
                          onChange={(e) => setGroupFormation(e.target.value)}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label>Palos principales (separados por coma)</Label>
                        <Input
                          value={stylesText}
                          onChange={(e) => setStylesText(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Correo</Label>
                        <Input
                          value={artistEmail}
                          onChange={(e) => setArtistEmail(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Teléfono</Label>
                        <Input
                          value={artistPhone}
                          onChange={(e) => setArtistPhone(e.target.value)}
                        />
                      </div>

                      {/* ─── Bloque Multimedia Principal y Póster ─── */}
                      <div className="sm:col-span-2 mt-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <Label className="font-bold text-amber-950 flex items-center gap-1.5">
                            <ImageIcon className="size-4 text-amber-800" />
                            Multimedia Principal & Póster (patreal / imagenprincipal)
                          </Label>
                          {artistImagenPrincipal && (
                            <button
                              type="button"
                              onClick={() => {
                                setArtistImagenPrincipal("")
                                setArtistPatReal("")
                              }}
                              className="text-xs text-rose-700 hover:underline"
                            >
                              Quitar archivo
                            </button>
                          )}
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <Label className="text-xs">Tipo MIME principal</Label>
                            <select
                              className="w-full rounded-md border bg-white px-3 py-1.5 text-xs"
                              value={artistMimeType}
                              onChange={(e) => setArtistMimeType(e.target.value)}
                            >
                              <option value=".jpg">.jpg (Imagen / Foto)</option>
                              <option value=".mp4">.mp4 (Vídeo)</option>
                              <option value=".mp3">.mp3 (Audio)</option>
                              <option value=".docx">.docx (Documento Word)</option>
                              <option value=".pdf">.pdf (Documento PDF)</option>
                            </select>
                          </div>
                          <div>
                            <Label className="text-xs">Ruta real física (patreal)</Label>
                            <Input
                              value={artistPatReal}
                              onChange={(e) => setArtistPatReal(e.target.value)}
                              placeholder="/var/data/... o https://..."
                              className="h-8 text-xs bg-white"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <Label className="text-xs">
                              Cargar Imagen o Póster (Base64 directo - Opción A)
                            </Label>
                            <div className="mt-1 flex items-center gap-2">
                              <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 shadow-2xs hover:bg-amber-100">
                                <Upload className="size-3.5" />
                                <span>Seleccionar archivo local</span>
                                <input
                                  type="file"
                                  accept="image/*,video/mp4,audio/mp3,application/pdf"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    if (file) {
                                      const reader = new FileReader()
                                      reader.onload = () => {
                                        const res = reader.result as string
                                        setArtistImagenPrincipal(res)
                                        if (file.type.includes("mp4")) setArtistMimeType(".mp4")
                                        else if (file.type.includes("mp3")) setArtistMimeType(".mp3")
                                        else if (file.type.includes("pdf")) setArtistMimeType(".pdf")
                                        else if (file.name.endsWith(".docx")) setArtistMimeType(".docx")
                                        else setArtistMimeType(".jpg")
                                      }
                                      reader.readAsDataURL(file)
                                    }
                                  }}
                                />
                              </label>
                              <span className="text-[11px] text-stone-500">
                                {artistImagenPrincipal
                                  ? "Archivo cargado en memoria"
                                  : "O pega directamente la URL/Base64 abajo"}
                              </span>
                            </div>
                            <Input
                              value={artistImagenPrincipal.slice(0, 100) + (artistImagenPrincipal.length > 100 ? "..." : "")}
                              onChange={(e) => setArtistImagenPrincipal(e.target.value)}
                              placeholder="data:image/jpeg;base64,... o https://..."
                              className="mt-1.5 h-7 text-[11px] bg-white font-mono"
                            />
                          </div>

                          {/* Previsualización del Póster con Icono de Vídeo si es MP4 */}
                          {artistImagenPrincipal && (
                            <div className="sm:col-span-2 flex items-center gap-3 rounded-lg border bg-white p-2">
                              <div className="relative size-16 shrink-0 overflow-hidden rounded-md border bg-stone-100">
                                <img
                                  src={artistImagenPrincipal}
                                  alt="Póster"
                                  className="size-full object-cover"
                                />
                                {artistMimeType === ".mp4" && (
                                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                    <PlayCircle className="size-6 text-white drop-shadow-md" />
                                  </div>
                                )}
                              </div>
                              <div className="text-xs">
                                <p className="font-semibold text-stone-900">
                                  {artistMimeType === ".mp4" ? "Póster de Vídeo (.mp4) con icono de reproducción" : "Imagen / Archivo Principal"}
                                </p>
                                <p className="text-[11px] text-stone-500 font-mono">
                                  Mime: {artistMimeType} {artistPatReal ? `· ${artistPatReal}` : ""}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* ─── Bloque Redes Sociales y Presencia Online ─── */}
                      <div className="sm:col-span-2 mt-2 rounded-xl border border-stone-200 bg-stone-50/50 p-3.5 space-y-2.5">
                        <Label className="font-bold text-stone-900 flex items-center gap-1.5">
                          <Globe className="size-4 text-stone-700" />
                          Presencia Online y Redes Sociales
                        </Label>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <Label className="text-xs">Página Web Oficial</Label>
                            <Input
                              value={artistWeb}
                              onChange={(e) => setArtistWeb(e.target.value)}
                              placeholder="https://..."
                              className="h-8 text-xs bg-white"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Label className="text-xs">Landing Soniquete.com (landingsoniquetecom)</Label>
                            <Input
                              value={artistLandingSoniqueteCom}
                              onChange={(e) => setArtistLandingSoniqueteCom(e.target.value)}
                              maxLength={512}
                              placeholder="https://soniqueteflamenco.com/..."
                              className="h-8 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Instagram (URL o usuario)</Label>
                            <Input
                              value={artistInstagramUrl}
                              onChange={(e) => setArtistInstagramUrl(e.target.value)}
                              placeholder="https://instagram.com/... o @usuario"
                              className="h-8 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Facebook (URL)</Label>
                            <Input
                              value={artistFacebookUrl}
                              onChange={(e) => setArtistFacebookUrl(e.target.value)}
                              placeholder="https://facebook.com/..."
                              className="h-8 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Telegram (URL o canal)</Label>
                            <Input
                              value={artistTelegramUrl}
                              onChange={(e) => setArtistTelegramUrl(e.target.value)}
                              placeholder="https://t.me/... o @canal"
                              className="h-8 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <Label className="text-xs">TikTok (URL o cuenta)</Label>
                            <Input
                              value={artistTiktokUrl}
                              onChange={(e) => setArtistTiktokUrl(e.target.value)}
                              placeholder="https://tiktok.com/@..."
                              className="h-8 text-xs bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* ─── Bloque Biografía Artística (HTML) ─── */}
                      <div className="sm:col-span-2 mt-2">
                        <div className="flex items-center justify-between mb-1">
                          <Label className="font-bold">Biografía artística (Admite formato HTML)</Label>
                          <button
                            type="button"
                            onClick={() => setShowBioPreview(!showBioPreview)}
                            className="text-xs font-semibold text-amber-800 hover:underline inline-flex items-center gap-1"
                          >
                            <Eye className="size-3" />
                            {showBioPreview ? "Ocultar vista previa" : "Ver vista previa HTML"}
                          </button>
                        </div>
                        {showBioPreview ? (
                          <div
                            className="rounded-lg border bg-white p-3 text-xs text-stone-800 prose prose-sm max-w-none min-h-[90px]"
                            dangerouslySetInnerHTML={{ __html: artistBio || "<i>Sin biografía escrita aún.</i>" }}
                          />
                        ) : (
                          <Textarea
                            rows={3}
                            value={artistBio}
                            onChange={(e) => setArtistBio(e.target.value)}
                            placeholder="<p>Trayectoria y palos de la artista...</p> o texto plano con párrafos."
                            className="font-mono text-xs bg-white"
                          />
                        )}
                        <p className="mt-1 text-[11px] text-stone-500">
                          Puedes usar etiquetas HTML estándar como &lt;p&gt;, &lt;b&gt;, &lt;ul&gt;, &lt;li&gt; o &lt;a href=&quot;...&quot;&gt;.
                        </p>
                      </div>

                      {/* ─── Master/Detail dentro del formulario: Artista del Mes ─── */}
                      {editingArtistId && (
                        <div className="sm:col-span-2 mt-2 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label className="font-bold text-amber-950 flex items-center gap-1.5">
                              <Sparkles className="size-4 text-amber-700" />
                              Artista del Mes (Master / Detail)
                            </Label>
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 text-xs bg-amber-800 hover:bg-amber-900 text-white"
                              disabled={!canManage}
                              onClick={() => {
                                resetMonthFeatureForm(editingArtistId)
                                setIsMonthFeatureModalOpen(true)
                              }}
                            >
                              <Plus className="size-3 mr-1" />
                              Añadir Mes/Año
                            </Button>
                          </div>
                          {(() => {
                            const list = (snapshot.artistMonthFeatures ?? []).filter(
                              (f) => f.artistId === editingArtistId,
                            )
                            if (list.length === 0) {
                              return (
                                <p className="text-xs text-stone-500">
                                  Sin meses asignados aún. Pulsa «Añadir Mes/Año» para asociar un mes, año y su URL landing.
                                </p>
                              )
                            }
                            return (
                              <div className="space-y-1.5">
                                {list.map((mf) => (
                                  <div
                                    key={mf.id}
                                    className="flex items-center justify-between gap-2 rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Badge className="bg-amber-100 text-amber-900 text-[10px]">
                                        {mf.month}/{mf.year}
                                      </Badge>
                                      <a
                                        href={mf.urllandingartistames}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="truncate text-sky-700 hover:underline"
                                        title={mf.urllandingartistames}
                                      >
                                        {mf.textolandingartistames || "Landing 1"}
                                      </a>
                                      {mf.urllandingartistames2 && (
                                        <a
                                          href={mf.urllandingartistames2}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="truncate text-sky-700 hover:underline"
                                          title={mf.urllandingartistames2}
                                        >
                                          · {mf.textolandingartistames2 || "Landing 2"}
                                        </a>
                                      )}
                                      {mf.urllandingartistames3 && (
                                        <a
                                          href={mf.urllandingartistames3}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="truncate text-sky-700 hover:underline"
                                          title={mf.urllandingartistames3}
                                        >
                                          · {mf.textolandingartistames3 || "Landing 3"}
                                        </a>
                                      )}
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="h-6 px-2 text-[11px]"
                                        onClick={() => loadMonthFeatureForEdit(mf)}
                                      >
                                        Editar
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="h-6 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                                        disabled={!canManage || isPending}
                                        onClick={() => {
                                          startTransition(async () => {
                                            await deleteArtistMonthFeatureAction(mf.id)
                                            setFeedback(`Registro Artista del Mes (${mf.month}/${mf.year}) eliminado.`)
                                            router.refresh()
                                          })
                                        }}
                                      >
                                        Borrar
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )
                          })()}
                        </div>
                      )}
                    </div>

                    <DialogFooter className="pt-2">
                      <Button type="button" variant="outline" onClick={resetArtistForm}>
                        Cancelar
                      </Button>
                      <Button
                        disabled={!canManage || isPending || !artisticName.trim()}
                        className="bg-amber-800 hover:bg-amber-900 text-white"
                        onClick={() => {
                          startTransition(async () => {
                            const payload = {
                              id: editingArtistId ?? undefined,
                              artisticName,
                              legalName: legalName || null,
                              discipline,
                              biography:
                                artistBio ||
                                `${artisticName}, especialista en ${stylesText}, con cuadro propio.`,
                              styles: stylesText
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                              bringsGroup,
                              groupFormation,
                              leadGuitarist,
                              alternateGuitarists: altGuitarists
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                              baseCacheEur: Number(baseCacheEur) || 2000,
                              minCacheEur: Number(minCacheEur) || 1400,
                              countryCode: artistCountryCode,
                              countryName: artistCountryName || getCountryNameByCode(artistCountryCode),
                              city: artistCity,
                              streetAddress: artistStreetAddress || null,
                              postalCode: artistPostalCode || null,
                              email: artistEmail || null,
                              phone: artistPhone || null,
                              websiteUrl: artistWeb || null,
                              landingsoniquetecom: artistLandingSoniqueteCom || null,
                              instagramUrl: artistInstagramUrl || null,
                              facebookUrl: artistFacebookUrl || null,
                              telegramUrl: artistTelegramUrl || null,
                              tiktokUrl: artistTiktokUrl || null,
                              imagenprincipal: artistImagenPrincipal || null,
                              mimeType: artistMimeType || ".jpg",
                              patreal: artistPatReal || null,
                              representativeId: artistRepId || null,
                              generateStandardMediaPack: !editingArtistId,
                            }
                            if (editingArtistId) {
                              await updateArtistAction(payload)
                              setFeedback(`Intérprete «${artisticName}» actualizado correctamente.`)
                            } else {
                              await createArtistAction(payload)
                              setFeedback(
                                `Intérprete «${artisticName}» dado de alta con su pack de vídeos.`,
                              )
                              if (appliedArtistSearch === null) {
                                setAppliedArtistSearch("")
                              }
                            }
                            resetArtistForm()
                            router.refresh()
                          })
                        }}
                      >
                        {editingArtistId
                          ? "Guardar Cambios del Intérprete"
                          : "Dar de Alta Intérprete + Pack 9 Vídeos"}
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Modal de Alta / Modificación de Pieza Multimedia / Pack de Vídeos */}
              <Dialog
                open={isMediaModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetMediaForm()
                  else setIsMediaModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-xl sm:p-6 lg:max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>
                      {editingMediaId
                        ? "Modificar Pieza Multimedia / Vídeo"
                        : "Añadir Pieza al Pack de Vídeos / YouTube"}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">

                    <div className="grid gap-2.5">
                      <div>
                        <Label>Intérprete</Label>
                        <select
                          className="w-full rounded-md border px-3 py-2 text-sm"
                          value={selectedArtistIdForMedia}
                          onChange={(e) => setSelectedArtistIdForMedia(e.target.value)}
                        >
                          {snapshot.artists.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.artisticName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>Tipo de Salida (9 vídeos .mp4, flyers, portadas o libre)</Label>
                        <select
                          className="w-full rounded-md border px-3 py-2 text-sm"
                          value={pieceCode}
                          onChange={(e) => setPieceCode(e.target.value)}
                        >
                          {FLAMENCO_MEDIA_PIECES.map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.label} ({p.formatLabel})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>Origen</Label>
                        <select
                          className="w-full rounded-md border px-3 py-2 text-sm"
                          value={sourcePlatform}
                          onChange={(e) =>
                            setSourcePlatform(e.target.value as MediaSourcePlatform)
                          }
                        >
                          {Object.entries(MEDIA_SOURCE_PLATFORM_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>Título de la pieza *</Label>
                        <Input
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder="Ej. Promo Horizontal 1 min o Directo en Sala Villanos"
                        />
                      </div>
                      <div>
                        <Label>URL o ruta del archivo o vídeo *</Label>
                        <Input
                          value={pieceUrl}
                          onChange={(e) => {
                            const val = e.target.value
                            setPieceUrl(val)
                            const detected = detectMediaPlatformFromUrl(val)
                            if (detected) {
                              setSourcePlatform(detected)
                            }
                          }}
                          placeholder="https://www.youtube.com/watch?v=2FZZ-JbxFqw, https://www.tiktok.com/@..., o /api/media/stream/..."
                        />
                        <p className="mt-1 text-[11px] text-stone-500">
                          Admite vídeos directos (.mp4), enlaces de YouTube (se detecta la miniatura e ID), TikTok, Vimeo o Instagram.
                        </p>
                        {extractYouTubeVideoId(pieceUrl) && (
                          <div className="mt-1.5 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-950">
                            <img
                              src={`https://img.youtube.com/vi/${extractYouTubeVideoId(pieceUrl)}/hqdefault.jpg`}
                              alt="Miniatura YouTube"
                              className="h-10 w-14 shrink-0 rounded object-cover border border-red-200"
                            />
                            <div>
                              <span className="font-semibold">Vídeo de YouTube detectado</span> (ID: {extractYouTubeVideoId(pieceUrl)})
                              <p className="text-[10px] text-red-700">Se usará como reproductor y miniatura oficial en la web y catálogo.</p>
                            </div>
                          </div>
                        )}
                        {sourcePlatform === "tiktok" && !extractYouTubeVideoId(pieceUrl) && pieceUrl.includes("tiktok") && (
                          <div className="mt-1.5 flex items-center gap-2 rounded-md border border-stone-300 bg-stone-100 p-2 text-xs text-stone-900">
                            <Video className="size-4 text-stone-800 shrink-0" />
                            <div>
                              <span className="font-semibold">Vídeo / Cuenta de TikTok detectado</span>
                              <p className="text-[10px] text-stone-600">Se vinculará como pieza de TikTok para difusión vertical en redes.</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <DialogFooter className="pt-2">
                      <Button type="button" variant="outline" onClick={resetMediaForm}>
                        Cancelar
                      </Button>
                      <Button
                        disabled={!canManage || isPending || !customTitle.trim() || !pieceUrl.trim()}
                        onClick={() => {
                          startTransition(async () => {
                            const meta =
                              FLAMENCO_MEDIA_PIECES.find((p) => p.code === pieceCode) ??
                              FLAMENCO_MEDIA_PIECES[0]
                            const payload = {
                              id: editingMediaId ?? undefined,
                              artistId: selectedArtistIdForMedia || null,
                              concertId: selectedConcertIdForMedia || null,
                              pieceCode,
                              customPieceLabel:
                                pieceCode === "custom_otro" ? customPieceLabel : null,
                              sourcePlatform,
                              title: customTitle,
                              formatLabel: meta.formatLabel,
                              durationSeconds: meta.durationSeconds,
                              maxSizeMb: meta.maxSizeMb,
                              dimensions: meta.dimensions,
                              recommendedUse: customUse || meta.recommendedUse,
                              fileUrl: pieceUrl,
                              releasePhase: meta.releasePhase,
                            }
                            if (editingMediaId) {
                              await updateMediaAssetAction(payload)
                              setFeedback(`Pieza «${customTitle}» modificada.`)
                            } else {
                              await createMediaAssetAction(payload)
                              setFeedback(`Pieza «${customTitle}» añadida al pack multimedia.`)
                            }
                            resetMediaForm()
                            router.refresh()
                          })
                        }}
                      >
                        {editingMediaId ? "Guardar Cambios de Pieza" : "Añadir Pieza Multimedia"}
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Modal Master / Detail: Material Multimedia para Web */}
              <Dialog
                open={isDetailModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetDetailForm(detailArtistId)
                  else setIsDetailModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-xl sm:p-6 lg:max-w-2xl">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-1.5 text-sky-950">
                      <Layers className="size-4 text-sky-700" />
                      {editingDetailId
                        ? "Modificar Detalle Multimedia Web"
                        : "Añadir Material Web Detalle (Master / Detail)"}
                    </DialogTitle>
                    <DialogDescription>
                      Recursos para la web ({landingUrl}) para que los clientes valoren contratar al intérprete.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3.5">

                    <div className="grid gap-2.5">
                      <div>
                        <Label className="text-xs">Intérprete asignado (Master)</Label>
                        <select
                          className="w-full rounded-md border px-3 py-1.5 text-xs bg-white"
                          value={detailArtistId}
                          onChange={(e) => setDetailArtistId(e.target.value)}
                        >
                          {snapshot.artists.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.artisticName} ({a.city})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <Label className="text-xs">Tipo MIME (sólo permitidos)</Label>
                          <select
                            className="w-full rounded-md border px-3 py-1.5 text-xs bg-white font-mono"
                            value={detailTipoMime}
                            onChange={(e) => setDetailTipoMime(e.target.value as FlamencoDetailMimeType)}
                          >
                            {FLAMENCO_DETAIL_MIME_TYPES.map((mime) => (
                              <option key={mime} value={mime}>
                                {FLAMENCO_DETAIL_MIME_LABELS[mime]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <Label className="text-xs">Orden de presentación</Label>
                          <Input
                            type="number"
                            value={detailOrden}
                            onChange={(e) => setDetailOrden(e.target.value)}
                            placeholder="0"
                            className="h-8 text-xs bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <Label className="text-xs">Ruta o URL del archivo o vídeo (path) *</Label>
                        <Input
                          value={detailPath}
                          onChange={(e) => {
                            const val = e.target.value
                            setDetailPath(val)
                            const detected = detectDetailMimeFromPath(val)
                            if (detected) {
                              setDetailTipoMime(detected)
                            }
                          }}
                          placeholder="https://www.youtube.com/watch?v=2FZZ-JbxFqw, https://www.tiktok.com/@..., o /media/..."
                          className="h-8 text-xs bg-white font-mono"
                        />
                        <p className="mt-1 text-[11px] text-stone-500">
                          Admite enlaces de YouTube (se detecta la miniatura e ID), TikTok, vídeos (.mp4), imágenes (.jpg), documentos (.pdf) o audios.
                        </p>
                        {extractYouTubeVideoId(detailPath) && (
                          <div className="mt-1.5 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-950">
                            <img
                              src={`https://img.youtube.com/vi/${extractYouTubeVideoId(detailPath)}/hqdefault.jpg`}
                              alt="Miniatura YouTube"
                              className="h-10 w-14 shrink-0 rounded object-cover border border-red-200"
                            />
                            <div>
                              <span className="font-semibold">Vídeo de YouTube detectado</span> (ID: {extractYouTubeVideoId(detailPath)})
                              <p className="text-[10px] text-red-700">Se usará como reproductor embebido y miniatura oficial en la web.</p>
                            </div>
                          </div>
                        )}
                        {(detailTipoMime === "tiktok" || detailPath.includes("tiktok")) && !extractYouTubeVideoId(detailPath) && (
                          <div className="mt-1.5 flex items-center gap-2 rounded-md border border-stone-300 bg-stone-100 p-2 text-xs text-stone-900">
                            <Video className="size-4 text-stone-800 shrink-0" />
                            <div>
                              <span className="font-semibold">Vídeo / Enlace de TikTok detectado</span>
                              <p className="text-[10px] text-stone-600">Se clasificará como material de TikTok para la web del artista.</p>
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <Label className="text-xs font-semibold">Texto a mostrar (Admite HTML y multilínea) *</Label>
                          <button
                            type="button"
                            onClick={() => setShowDetailTextoPreview(!showDetailTextoPreview)}
                            className="text-[11px] font-medium text-sky-800 hover:underline inline-flex items-center gap-1"
                          >
                            <Eye className="size-3" />
                            {showDetailTextoPreview ? "Modo edición" : "Vista previa HTML"}
                          </button>
                        </div>
                        {showDetailTextoPreview ? (
                          <div
                            className="rounded-lg border bg-white p-2.5 text-xs text-stone-800 prose prose-xs max-w-none min-h-[60px] whitespace-pre-wrap break-words"
                            dangerouslySetInnerHTML={{
                              __html: detailTextoMostrar || "<i>Sin texto a mostrar aún.</i>",
                            }}
                          />
                        ) : (
                          <Textarea
                            value={detailTextoMostrar}
                            onChange={(e) => setDetailTextoMostrar(e.target.value)}
                            placeholder="Ej. Vídeo Completo de Presentación... Admite <p>, <strong>, listas, saltos de línea..."
                            rows={3}
                            className="text-xs bg-white font-mono"
                          />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <Label className="text-xs font-semibold">Tooltip descriptivo (Admite HTML y multilínea)</Label>
                          <button
                            type="button"
                            onClick={() => setShowDetailTooltipPreview(!showDetailTooltipPreview)}
                            className="text-[11px] font-medium text-sky-800 hover:underline inline-flex items-center gap-1"
                          >
                            <Eye className="size-3" />
                            {showDetailTooltipPreview ? "Modo edición" : "Vista previa HTML"}
                          </button>
                        </div>
                        {showDetailTooltipPreview ? (
                          <div
                            className="rounded-lg border bg-white p-2.5 text-xs text-stone-800 prose prose-xs max-w-none min-h-[60px] whitespace-pre-wrap break-words"
                            dangerouslySetInnerHTML={{
                              __html: detailTooltip || "<i>Sin tooltip descriptivo aún.</i>",
                            }}
                          />
                        ) : (
                          <Textarea
                            value={detailTooltip}
                            onChange={(e) => setDetailTooltip(e.target.value)}
                            placeholder="Ej. Grabación en directo en el Teatro Real... Admite etiquetas HTML y formato enriquecido..."
                            rows={3}
                            className="text-xs bg-white font-mono"
                          />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={detailPertenecePack}
                            onChange={(e) => setDetailPertenecePack(e.target.checked)}
                            className="rounded border-stone-300 text-sky-800"
                          />
                          <span className="font-medium text-stone-700">Pertenece al Pack promocional</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={detailVisibleWeb}
                            onChange={(e) => setDetailVisibleWeb(e.target.checked)}
                            className="rounded border-stone-300 text-emerald-800"
                          />
                          <span className="font-medium text-stone-700">Visible en la Web para clientes</span>
                        </label>
                      </div>

                      <DialogFooter className="pt-2">
                        <Button type="button" variant="outline" onClick={() => resetDetailForm(detailArtistId)}>
                          Cancelar
                        </Button>
                        <Button
                          disabled={!canManage || isPending || !detailPath.trim() || !detailArtistId}
                          className="bg-sky-800 hover:bg-sky-900 text-white"
                          onClick={() => {
                            startTransition(async () => {
                              const payload = {
                                id: editingDetailId ?? undefined,
                                artistId: detailArtistId,
                                path: detailPath.trim(),
                                tipoMime: detailTipoMime,
                                pertenecePack: detailPertenecePack,
                                textoMostrar: detailTextoMostrar.trim() || detailPath.trim(),
                                tooltip: detailTooltip.trim(),
                                visibleWeb: detailVisibleWeb,
                                orden: Number(detailOrden) || 0,
                              }
                              if (editingDetailId) {
                                await updateArtistWebMediaDetailAction(payload)
                                setFeedback(`Detalle multimedia «${payload.textoMostrar}» actualizado.`)
                              } else {
                                await createArtistWebMediaDetailAction(payload)
                                setFeedback(`Detalle multimedia «${payload.textoMostrar}» creado con éxito.`)
                              }
                              resetDetailForm(detailArtistId)
                              router.refresh()
                            })
                          }}
                        >
                          {editingDetailId ? "Guardar Cambios de Detalle" : "Añadir Detalle Multimedia a la Web"}
                        </Button>
                      </DialogFooter>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Modal Master / Detail: Artista del Mes (Año, Mes, URL Landing) */}
              <Dialog
                open={isMonthFeatureModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetMonthFeatureForm(monthFeatureArtistId)
                  else setIsMonthFeatureModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-xl sm:p-6 lg:max-w-2xl">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-1.5 text-amber-950">
                      <Sparkles className="size-4 text-amber-700" />
                      {editingMonthFeatureId ? "Editar Artista del Mes" : "Añadir Artista del Mes"}
                    </DialogTitle>
                    <DialogDescription>
                      Asocia el intérprete a un mes y año concretos con su URL de landing (urllandingartistames).
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label>Intérprete *</Label>
                      <select
                        className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                        value={monthFeatureArtistId}
                        disabled={Boolean(editingMonthFeatureId)}
                        onChange={(e) => setMonthFeatureArtistId(e.target.value)}
                      >
                        <option value="">Selecciona intérprete...</option>
                        {snapshot.artists.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.artisticName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Año (4 dígitos) *</Label>
                        <Input
                          value={monthFeatureYear}
                          onChange={(e) => setMonthFeatureYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                          maxLength={4}
                          placeholder="2026"
                        />
                      </div>
                      <div>
                        <Label>Mes (2 dígitos) *</Label>
                        <select
                          className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                          value={monthFeatureMonth}
                          onChange={(e) => setMonthFeatureMonth(e.target.value)}
                        >
                          <option value="01">01 - Enero</option>
                          <option value="02">02 - Febrero</option>
                          <option value="03">03 - Marzo</option>
                          <option value="04">04 - Abril</option>
                          <option value="05">05 - Mayo</option>
                          <option value="06">06 - Junio</option>
                          <option value="07">07 - Julio</option>
                          <option value="08">08 - Agosto</option>
                          <option value="09">09 - Septiembre</option>
                          <option value="10">10 - Octubre</option>
                          <option value="11">11 - Noviembre</option>
                          <option value="12">12 - Diciembre</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2 rounded-lg border bg-stone-50/70 p-2.5">
                      <div>
                        <Label className="text-xs">URL Landing 1 (urllandingartistames) *</Label>
                        <Input
                          value={monthFeatureUrl}
                          onChange={(e) => setMonthFeatureUrl(e.target.value)}
                          maxLength={1024}
                          placeholder="https://soniqueteflamenco.com/artista-del-mes/..."
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Texto en pantalla Landing 1 (textolandingartistames)</Label>
                        <Input
                          value={monthFeatureTexto}
                          onChange={(e) => setMonthFeatureTexto(e.target.value)}
                          placeholder="Ej. Ver especial del mes · Entrevista y vídeo"
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 rounded-lg border bg-stone-50/70 p-2.5">
                      <div>
                        <Label className="text-xs">URL Landing 2 (urllandingartistames2) *</Label>
                        <Input
                          value={monthFeatureUrl2}
                          onChange={(e) => setMonthFeatureUrl2(e.target.value)}
                          maxLength={1024}
                          placeholder="https://soniqueteflamenco.com/artista-del-mes-2/..."
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Texto en pantalla Landing 2 (textolandingartistames2)</Label>
                        <Input
                          value={monthFeatureTexto2}
                          onChange={(e) => setMonthFeatureTexto2(e.target.value)}
                          placeholder="Ej. Ver galería de fotos"
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 rounded-lg border bg-stone-50/70 p-2.5">
                      <div>
                        <Label className="text-xs">URL Landing 3 (urllandingartistames3) *</Label>
                        <Input
                          value={monthFeatureUrl3}
                          onChange={(e) => setMonthFeatureUrl3(e.target.value)}
                          maxLength={1024}
                          placeholder="https://soniqueteflamenco.com/artista-del-mes-3/..."
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Texto en pantalla Landing 3 (textolandingartistames3)</Label>
                        <Input
                          value={monthFeatureTexto3}
                          onChange={(e) => setMonthFeatureTexto3(e.target.value)}
                          placeholder="Ej. Reservar espectáculo"
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                    </div>
                    <DialogFooter className="pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => resetMonthFeatureForm(monthFeatureArtistId)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        disabled={
                          !canManage ||
                          isPending ||
                          !monthFeatureArtistId ||
                          !/^\d{4}$/.test(monthFeatureYear.trim()) ||
                          !monthFeatureUrl.trim() ||
                          !monthFeatureUrl2.trim() ||
                          !monthFeatureUrl3.trim()
                        }
                        className="bg-amber-800 hover:bg-amber-900 text-white"
                        onClick={() => {
                          startTransition(async () => {
                            if (editingMonthFeatureId) {
                              await updateArtistMonthFeatureAction({
                                id: editingMonthFeatureId,
                                year: monthFeatureYear.trim(),
                                month: monthFeatureMonth,
                                urllandingartistames: monthFeatureUrl.trim(),
                                textolandingartistames: monthFeatureTexto.trim(),
                                urllandingartistames2: monthFeatureUrl2.trim(),
                                textolandingartistames2: monthFeatureTexto2.trim(),
                                urllandingartistames3: monthFeatureUrl3.trim(),
                                textolandingartistames3: monthFeatureTexto3.trim(),
                              })
                              setFeedback(
                                `Artista del Mes (${monthFeatureMonth}/${monthFeatureYear}) actualizado.`,
                              )
                            } else {
                              await createArtistMonthFeatureAction({
                                artistId: monthFeatureArtistId,
                                year: monthFeatureYear.trim(),
                                month: monthFeatureMonth,
                                urllandingartistames: monthFeatureUrl.trim(),
                                textolandingartistames: monthFeatureTexto.trim(),
                                urllandingartistames2: monthFeatureUrl2.trim(),
                                textolandingartistames2: monthFeatureTexto2.trim(),
                                urllandingartistames3: monthFeatureUrl3.trim(),
                                textolandingartistames3: monthFeatureTexto3.trim(),
                              })
                              setFeedback(
                                `Artista del Mes (${monthFeatureMonth}/${monthFeatureYear}) registrado.`,
                              )
                            }
                            resetMonthFeatureForm(monthFeatureArtistId)
                            router.refresh()
                          })
                        }}
                      >
                        {editingMonthFeatureId ? "Guardar Cambios" : "Guardar Artista del Mes"}
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}

          {/* ─── SUB-PESTAÑA b.2: REPRESENTANTES (Diseño limpio: Buscar, Limpiar, Altas, Edición y Borrado) ─── */}
          {maintSubTab === "representantes" && (
            <div className="space-y-4">
              <SearchToolbar
                value={searchReps}
                onChange={setSearchReps}
                onSearch={handleSearchReps}
                onClear={handleClearReps}
                canClear={searchReps.length > 0 || appliedRepsSearch !== null}
                placeholder="Buscar representante por nombre, agencia o ciudad..."
                countLabel={
                  appliedRepsSearch === null
                    ? `0 de ${snapshot.representatives.length} representantes`
                    : `${filteredReps.length} de ${snapshot.representatives.length} representantes`
                }
                actionSlot={
                  <Button
                    type="button"
                    size="sm"
                    disabled={!canManage}
                    onClick={openNewRepModal}
                    className="bg-amber-800 text-white hover:bg-amber-900"
                  >
                    <Plus className="size-4" />
                    Nuevo Representante
                  </Button>
                }
              />

              {appliedRepsSearch === null ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  Escribe un texto (por ejemplo nombre, agencia o ciudad) y pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> para desplegar los resultados, o pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> con el campo vacío para ver todos los representantes.
                </div>
              ) : filteredReps.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  <p>
                    No se encontraron representantes que coincidan con{" "}
                    <strong className="text-stone-900">«{appliedRepsSearch.trim()}»</strong>.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleClearReps}
                    className="mt-3"
                  >
                    Limpiar búsqueda
                  </Button>
                </div>
              ) : null}

              <div className="space-y-3">

                {filteredReps.map((rep) => (
                  <div
                    key={rep.id}
                    className={`rounded-xl border bg-white p-4 shadow-xs ${
                      editingRepId === rep.id ? "ring-2 ring-amber-600" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-stone-900">{rep.fullName}</h4>
                          <Badge variant="secondary">{rep.roleKind}</Badge>
                          <Badge className="bg-amber-100 text-amber-900">
                            Comisión global {rep.commissionPercent}%
                          </Badge>
                          <Badge
                            variant="outline"
                            className={
                              rep.canDiscussMoneyDirectly
                                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                : "border-stone-300 bg-stone-50 text-stone-700"
                            }
                          >
                            Dinero directo: {rep.canDiscussMoneyDirectly ? "Sí (S)" : "No (N)"}
                          </Badge>
                        </div>
                        <p className="text-xs text-stone-500">
                          {rep.agencyName || "Agencia propia"} ·{" "}
                          {[
                            rep.streetAddress,
                            rep.postalCode,
                            rep.city,
                            `${rep.countryName || getCountryNameByCode(rep.countryCode)} (${rep.countryCode || "ES"})`,
                          ]
                            .filter(Boolean)
                            .join(", ")}{" "}
                          · {rep.email} · {rep.phone}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 text-xs"
                          onClick={() => loadRepForEdit(rep)}
                        >
                          <Edit3 className="size-3.5" /> Modificar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!canManage || isPending}
                          className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                          onClick={() => {
                            const repArtists = snapshot.artists.filter((a) => a.representativeId === rep.id)
                            const repConcerts = snapshot.concerts.filter((c) => c.representativeId === rep.id)

                            setDeletionConfirm({
                              title: `¿Confirmar baja de «${rep.fullName}» y avisar a representados?`,
                              entityName: rep.fullName,
                              description:
                                repArtists.length > 0
                                  ? `Se dará de baja al representante. El sistema avisará de inmediato a los ${repArtists.length} artista(s) representados comunicándoles que a partir de este momento pasan a representarse a sí mismos (auto-representación) y solicitará su confirmación:`
                                  : "Se dará de baja el representante. Actualmente no tiene artistas asignados.",
                              warnings: [
                                ...(repArtists.length > 0
                                  ? repArtists.map(
                                      (a) =>
                                        `• Intérprete: ${a.artisticName} (${a.discipline}) -> Se le notifica cese y pasa a auto-representación`,
                                    )
                                  : ["Sin artistas a notificar."]),
                                repConcerts.length > 0
                                  ? `Se desvincularán ${repConcerts.length} evento(s) programados.`
                                  : "Sin eventos vinculados.",
                              ],
                              onConfirm: async () => {
                                const res = await deleteRepresentativeAction(rep.id)
                                if (editingRepId === rep.id) resetRepForm()
                                const notifiedCount = res?.notifiedArtists?.length ?? repArtists.length
                                setFeedback(
                                  `Representante «${rep.fullName}» dado de baja. Se ha avisado a ${notifiedCount} artista(s) notificándoles que pasan a representarse a sí mismos.`,
                                )
                                router.refresh()
                              },
                            })
                          }}
                        >
                          <Trash2 className="size-3.5" /> Baja
                        </Button>
                      </div>
                    </div>

                    {/* Tabla Master / Detail: Artistas representados por este representante */}
                    {(() => {
                      const repArtists = snapshot.artists.filter((a) => a.representativeId === rep.id)
                      const isRepArtistsExpanded = expandedRepIdForArtists === rep.id
                      return (
                        <div className="mt-2.5 rounded-lg bg-stone-50 border border-stone-200/80 p-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-stone-800 flex items-center gap-1.5">
                              <Guitar className="size-3.5 text-amber-800" />
                              Artistas que representa ({repArtists.length}):
                            </span>
                            {repArtists.length > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant={isRepArtistsExpanded ? "default" : "outline"}
                                className="h-7 px-2.5 text-[11px] gap-1"
                                onClick={() =>
                                  setExpandedRepIdForArtists(isRepArtistsExpanded ? null : rep.id)
                                }
                              >
                                <Eye className="size-3" />
                                {isRepArtistsExpanded
                                  ? "Ocultar tabla detalle"
                                  : `Ver tabla detalle (${repArtists.length})`}
                              </Button>
                            )}
                          </div>
                          {repArtists.length === 0 ? (
                            <p className="mt-1 text-[11px] italic text-stone-400">
                              Actualmente no representa a ningún artista (disponible).
                            </p>
                          ) : isRepArtistsExpanded ? (
                            <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-stone-100 text-[11px] text-stone-600">
                                  <tr>
                                    <th className="px-2.5 py-1.5 font-semibold">Intérprete</th>
                                    <th className="px-2.5 py-1.5 font-semibold">Disciplina</th>
                                    <th className="px-2.5 py-1.5 font-semibold">Ubicación</th>
                                    <th className="px-2.5 py-1.5 font-semibold">Comisión</th>
                                    <th className="px-2.5 py-1.5 font-semibold">Dinero directo</th>
                                    <th className="px-2.5 py-1.5 font-semibold">Acuerdo mutuo</th>
                                    <th className="px-2.5 py-1.5 text-right font-semibold">Acciones</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-stone-100">
                                  {repArtists.map((art) => {
                                    const detail = (snapshot.representativeArtists ?? []).find(
                                      (ra) => ra.representativeId === rep.id && ra.artistId === art.id,
                                    )
                                    const effectiveCommission = resolveEffectiveCommissionPercent(
                                      rep.commissionPercent,
                                      detail?.commissionPercent,
                                    )
                                    const effectiveMoney = resolveEffectiveCanDiscussMoney(
                                      Boolean(rep.canDiscussMoneyDirectly),
                                      detail?.canDiscussMoneyDirectly,
                                    )
                                    const hasCustomCommission =
                                      detail?.commissionPercent !== undefined &&
                                      detail.commissionPercent !== 0
                                    const hasCustomMoney =
                                      detail?.canDiscussMoneyDirectly !== null &&
                                      detail?.canDiscussMoneyDirectly !== undefined
                                    return (
                                      <tr key={art.id} className="hover:bg-stone-50">
                                        <td className="px-2.5 py-1.5 font-semibold text-stone-900">
                                          {art.artisticName}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-stone-600">{art.discipline}</td>
                                        <td className="px-2.5 py-1.5 text-stone-600">
                                          {art.city} ({art.countryCode || "ES"})
                                        </td>
                                        <td className="px-2.5 py-1.5">
                                          <Badge className="bg-amber-100 text-amber-900 text-[10px]">
                                            {effectiveCommission}%
                                            {hasCustomCommission ? " (artista)" : " (global)"}
                                          </Badge>
                                        </td>
                                        <td className="px-2.5 py-1.5">
                                          <Badge
                                            variant="outline"
                                            className={`text-[10px] ${
                                              effectiveMoney
                                                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                                : "border-stone-300 bg-stone-50 text-stone-700"
                                            }`}
                                          >
                                            {effectiveMoney ? "Sí (S)" : "No (N)"}
                                            {hasCustomMoney ? " (artista)" : " (general)"}
                                          </Badge>
                                        </td>
                                        <td className="px-2.5 py-1.5">
                                          {detail?.mutualAgreementConfirmed ?? art.representativeAgreed ? (
                                            <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px]">
                                              ✓ Confirmado
                                            </Badge>
                                          ) : (
                                            <Badge className="bg-amber-50 text-amber-800 border border-amber-200 text-[10px]">
                                              Pendiente
                                            </Badge>
                                          )}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-right">
                                          <div className="inline-flex items-center gap-1">
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              className="h-6 px-2 text-[11px]"
                                              onClick={() => setViewingArtist(art)}
                                            >
                                              Ver ficha
                                            </Button>
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              className="h-6 px-2 text-[11px]"
                                              onClick={() => handleModifyArtistDirectly(art)}
                                            >
                                              Editar
                                            </Button>
                                          </div>
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {repArtists.map((art) => {
                                const detail = (snapshot.representativeArtists ?? []).find(
                                  (ra) => ra.representativeId === rep.id && ra.artistId === art.id,
                                )
                                const effectiveCommission = resolveEffectiveCommissionPercent(
                                  rep.commissionPercent,
                                  detail?.commissionPercent,
                                )
                                const effectiveMoney = resolveEffectiveCanDiscussMoney(
                                  Boolean(rep.canDiscussMoneyDirectly),
                                  detail?.canDiscussMoneyDirectly,
                                )
                                const hasCustomCommission =
                                  detail?.commissionPercent !== undefined && detail.commissionPercent !== 0
                                const hasCustomMoney =
                                  detail?.canDiscussMoneyDirectly !== null &&
                                  detail?.canDiscussMoneyDirectly !== undefined
                                return (
                                  <button
                                    key={art.id}
                                    type="button"
                                    onClick={() => setViewingArtist(art)}
                                    className="inline-flex flex-wrap items-center gap-1.5 rounded-md bg-white border border-stone-200 px-2 py-0.5 text-xs text-stone-800 shadow-2xs hover:border-amber-400 hover:bg-amber-50/70 transition-colors cursor-pointer group text-left"
                                    title="Clic para ver o modificar los datos de este intérprete"
                                  >
                                    <span className="font-semibold text-stone-900 group-hover:text-amber-900">
                                      {art.artisticName}
                                    </span>
                                    <span className="text-[10px] text-stone-500 uppercase font-mono">
                                      ({art.discipline})
                                    </span>
                                    <span className="inline-flex items-center text-[10px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-1 rounded">
                                      {effectiveCommission}%{hasCustomCommission ? " (artista)" : ""}
                                    </span>
                                    <span
                                      className={`inline-flex items-center text-[10px] font-semibold px-1 rounded border ${
                                        effectiveMoney
                                          ? "text-emerald-900 bg-emerald-50 border-emerald-200"
                                          : "text-stone-700 bg-stone-100 border-stone-200"
                                      }`}
                                    >
                                      Dinero: {effectiveMoney ? "S" : "N"}
                                      {hasCustomMoney ? " (artista)" : ""}
                                    </span>
                                    <Eye className="size-3 text-stone-400 group-hover:text-amber-700 ml-0.5" />
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })()}

                    {rep.notes && <p className="mt-2 text-xs text-stone-600">{rep.notes}</p>}
                  </div>
                ))}
              </div>

              {/* Modal Alta / Modificación de Representante */}
              <Dialog
                open={isRepModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetRepForm()
                  else setIsRepModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-2xl sm:p-6 lg:max-w-4xl xl:max-w-5xl">
                  <DialogHeader>
                    <DialogTitle>
                      {editingRepId ? "Modificar Representante" : "Alta de Representante"}
                    </DialogTitle>
                    <DialogDescription>
                      Gestiona los datos del representante y los artistas a los que representa.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="min-w-0 space-y-4">

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="sm:col-span-2 lg:col-span-1">
                    <Label>Nombre completo *</Label>
                    <Input value={repName} onChange={(e) => setRepName(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <Label>Agencia / Oficina</Label>
                    <Input value={repAgency} onChange={(e) => setRepAgency(e.target.value)} />
                  </div>
                  <div>
                    <Label>Rol</Label>
                    <select
                      className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                      value={repRoleKind}
                      onChange={(e) =>
                        setRepRoleKind(
                          e.target.value as
                            | "manager"
                            | "booking_agent"
                            | "apoderado"
                            | "productor",
                        )
                      }
                    >
                      <option value="manager">Manager</option>
                      <option value="booking_agent">Booking Agent</option>
                      <option value="apoderado">Apoderado</option>
                      <option value="productor">Productor</option>
                    </select>
                  </div>
                  <div>
                    <Label>Comisión global (%)</Label>
                    <Input
                      type="number"
                      value={repCommission}
                      onChange={(e) => setRepCommission(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <Label>
                      ¿Se puede hablar directamente con sus artistas sobre dinero? (soniqueteflamenco.com)
                    </Label>
                    <select
                      className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                      value={repCanDiscussMoney ? "S" : "N"}
                      onChange={(e) => setRepCanDiscussMoney(e.target.value === "S")}
                    >
                      <option value="N">No (N) — Tratar condiciones económicas solo con el representante</option>
                      <option value="S">Sí (S) — Se puede hablar directamente de dinero con sus artistas</option>
                    </select>
                  </div>
                  <div>
                    <Label>País normalizado (ISO)</Label>
                    <select
                      className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                      value={repCountryCode}
                      onChange={(e) => {
                        const code = e.target.value
                        setRepCountryCode(code)
                        setRepCountryName(getCountryNameByCode(code))
                      }}
                    >
                      {NORMALIZED_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>País (descripción)</Label>
                    <Input
                      value={repCountryName}
                      onChange={(e) => setRepCountryName(e.target.value)}
                      placeholder="España"
                    />
                  </div>
                  <div>
                    <Label>Ciudad</Label>
                    <Input value={repCity} onChange={(e) => setRepCity(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <Label>Calle y número</Label>
                    <Input
                      value={repStreetAddress}
                      onChange={(e) => setRepStreetAddress(e.target.value)}
                      placeholder="Ej. Avenida de la Constitución, 15, 3º"
                    />
                  </div>
                  <div>
                    <Label>Código postal</Label>
                    <Input
                      value={repPostalCode}
                      onChange={(e) => setRepPostalCode(e.target.value)}
                      maxLength={20}
                      placeholder="Ej. 41004"
                    />
                  </div>
                  <div>
                    <Label>Teléfono</Label>
                    <Input value={repPhone} onChange={(e) => setRepPhone(e.target.value)} />
                  </div>
                  <div className="sm:col-span-1 lg:col-span-2">
                    <Label>Email</Label>
                    <Input value={repEmail} onChange={(e) => setRepEmail(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <Label>Notas</Label>
                    <Textarea
                      rows={2}
                      value={repNotes}
                      onChange={(e) => setRepNotes(e.target.value)}
                    />
                  </div>
                </div>

                {/* SECCIÓN ARTISTAS REPRESENTADOS & ACUERDO MUTUO */}
                <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <Guitar className="size-3.5 text-amber-800" />
                      Artistas que representa ({repSelectedArtistIds.length})
                    </Label>
                    <span className="text-[10px] text-stone-500 font-medium">
                      1 artista = 1 representante
                    </span>
                  </div>

                  {/* Tabla Master/Detail completa de artistas asignados */}
                  {repSelectedArtistIds.length === 0 ? (
                    <p className="text-xs italic text-stone-500 bg-white p-2.5 rounded-lg border border-dashed border-stone-300 text-center">
                      Ningún artista asignado actualmente a este representante.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-100 text-[11px] text-stone-700">
                          <tr>
                            <th className="px-2.5 py-2 font-semibold">Intérprete</th>
                            <th className="px-2.5 py-2 font-semibold">Comisión (%) · 0 = global</th>
                            <th className="px-2.5 py-2 font-semibold">Hablar dinero (soniqueteflamenco.com)</th>
                            <th className="px-2.5 py-2 font-semibold">Acuerdo mutuo</th>
                            <th className="px-2.5 py-2 text-right font-semibold">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {repSelectedArtistIds.map((artId) => {
                            const art = snapshot.artists.find((a) => a.id === artId)
                            if (!art) return null
                            const detail = repArtistDetails[art.id] ?? {
                              commissionPercent: 0,
                              canDiscussMoneyDirectly: null,
                              mutualAgreementConfirmed: art.representativeAgreed ?? true,
                            }
                            const globalComm = Number(repCommission) || 15
                            const effectiveComm = resolveEffectiveCommissionPercent(
                              globalComm,
                              detail.commissionPercent,
                            )
                            const effectiveMoney = resolveEffectiveCanDiscussMoney(
                              repCanDiscussMoney,
                              detail.canDiscussMoneyDirectly,
                            )
                            return (
                              <tr key={art.id} className="align-top hover:bg-stone-50/70">
                                <td className="px-2.5 py-2">
                                  <div className="font-bold text-stone-900">{art.artisticName}</div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-stone-500">
                                    <span className="font-mono">({art.discipline})</span>
                                    <span>· {art.city}</span>
                                    <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1 rounded">
                                      ✓ Acuerdo mutuo
                                    </span>
                                  </div>
                                </td>
                                <td className="px-2.5 py-2 min-w-[140px]">
                                  <Input
                                    type="number"
                                    min={0}
                                    max={50}
                                    value={detail.commissionPercent}
                                    onChange={(e) => {
                                      const val = Math.max(0, Math.min(50, Number(e.target.value) || 0))
                                      setRepArtistDetails((prev) => ({
                                        ...prev,
                                        [art.id]: {
                                          ...detail,
                                          commissionPercent: val,
                                        },
                                      }))
                                    }}
                                    className="h-7 w-24 text-xs bg-stone-50"
                                  />
                                  <div className="mt-1 text-[10px] text-amber-900 font-semibold">
                                    Efectiva: {effectiveComm}%
                                  </div>
                                </td>
                                <td className="px-2.5 py-2 min-w-[190px]">
                                  <select
                                    className="h-7 w-full rounded-md border border-stone-300 px-2 text-xs bg-stone-50"
                                    value={
                                      detail.canDiscussMoneyDirectly === null
                                        ? ""
                                        : detail.canDiscussMoneyDirectly
                                          ? "S"
                                          : "N"
                                    }
                                    onChange={(e) => {
                                      const v = e.target.value
                                      const parsed = v === "" ? null : v === "S"
                                      setRepArtistDetails((prev) => ({
                                        ...prev,
                                        [art.id]: {
                                          ...detail,
                                          canDiscussMoneyDirectly: parsed,
                                        },
                                      }))
                                    }}
                                  >
                                    <option value="">
                                      Heredar general ({repCanDiscussMoney ? "Sí (S)" : "No (N)"})
                                    </option>
                                    <option value="S">Sí (S) — Prevalece</option>
                                    <option value="N">No (N) — Prevalece</option>
                                  </select>
                                  <div className="mt-1 text-[10px] text-amber-900 font-semibold">
                                    Efectivo: {effectiveMoney ? "Sí (S)" : "No (N)"}
                                  </div>
                                </td>
                                <td className="px-2.5 py-2">
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-stone-800">
                                    <input
                                      type="checkbox"
                                      checked={detail.mutualAgreementConfirmed}
                                      onChange={(e) => {
                                        const checked = e.target.checked
                                        setRepArtistDetails((prev) => ({
                                          ...prev,
                                          [art.id]: {
                                            ...detail,
                                            mutualAgreementConfirmed: checked,
                                          },
                                        }))
                                      }}
                                      className="rounded border-stone-300 text-emerald-700"
                                    />
                                    <span className={detail.mutualAgreementConfirmed ? "text-emerald-800 font-semibold" : "text-amber-800"}>
                                      {detail.mutualAgreementConfirmed ? "Confirmado" : "Pendiente"}
                                    </span>
                                  </label>
                                </td>
                                <td className="px-2.5 py-2 text-right whitespace-nowrap">
                                  <div className="inline-flex flex-wrap justify-end gap-1">
                                    <Button
                                      size="sm"
                                      type="button"
                                      variant="outline"
                                      className="h-6 px-2 text-[11px] gap-1 text-amber-900 border-amber-300 bg-amber-50 hover:bg-amber-100"
                                      onClick={() => setViewingArtist(art)}
                                    >
                                      <Eye className="size-3" /> Ver
                                    </Button>
                                    <Button
                                      size="sm"
                                      type="button"
                                      variant="outline"
                                      className="h-6 px-2 text-[11px] gap-1"
                                      onClick={() => handleModifyArtistDirectly(art)}
                                    >
                                      <Edit3 className="size-3" /> Editar
                                    </Button>
                                    <Button
                                      size="sm"
                                      type="button"
                                      variant="ghost"
                                      className="h-6 px-1.5 text-[11px] text-rose-700 hover:bg-rose-50"
                                      onClick={() => {
                                        setRepSelectedArtistIds(repSelectedArtistIds.filter((id) => id !== art.id))
                                        setRepArtistDetails((prev) => {
                                          const next = { ...prev }
                                          delete next[art.id]
                                          return next
                                        })
                                      }}
                                    >
                                      Desvincular
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Selector para añadir otro artista */}
                  <div className="space-y-1 pt-2 border-t border-amber-200/80">
                    <Label className="text-[11px] font-semibold text-stone-700">
                      Asignar artista a este representante:
                    </Label>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <select
                        className="w-full min-w-0 flex-1 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
                        value={artistToAddId}
                        onChange={(e) => setArtistToAddId(e.target.value)}
                      >
                        <option value="">-- Seleccionar artista del catálogo --</option>
                        {snapshot.artists
                          .filter((a) => !repSelectedArtistIds.includes(a.id))
                          .map((a) => {
                            const otherRep =
                              a.representativeId && a.representativeId !== editingRepId
                                ? snapshot.representatives.find((r) => r.id === a.representativeId)
                                : null
                            return (
                              <option key={a.id} value={a.id}>
                                {a.artisticName} ({a.discipline})
                                {otherRep ? ` [Con: ${otherRep.fullName}]` : " [Auto-representado]"}
                              </option>
                            )
                          })}
                      </select>
                      {artistToAddId && (() => {
                        const targetArt = snapshot.artists.find((a) => a.id === artistToAddId)
                        if (!targetArt) return null
                        return (
                          <Button
                            size="sm"
                            type="button"
                            variant="outline"
                            className="h-7 px-2 text-xs gap-1 border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
                            onClick={() => setViewingArtist(targetArt)}
                            title="Ver / Modificar ficha de este intérprete"
                          >
                            <Eye className="size-3 text-amber-700" /> Ver
                          </Button>
                        )
                      })()}
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        disabled={!artistToAddId}
                        className="h-7 text-xs bg-white text-stone-800"
                        onClick={() => {
                          if (artistToAddId && !repSelectedArtistIds.includes(artistToAddId)) {
                            setRepSelectedArtistIds([...repSelectedArtistIds, artistToAddId])
                            setRepArtistDetails((prev) => ({
                              ...prev,
                              [artistToAddId]: prev[artistToAddId] ?? {
                                commissionPercent: 0,
                                canDiscussMoneyDirectly: null,
                                mutualAgreementConfirmed: true,
                              },
                            }))
                            setArtistToAddId("")
                          }
                        }}
                      >
                        <Plus className="size-3 mr-1" /> Asignar
                      </Button>
                    </div>
                    {(() => {
                      const targetArt = snapshot.artists.find((a) => a.id === artistToAddId)
                      const otherRep =
                        targetArt?.representativeId && targetArt.representativeId !== editingRepId
                          ? snapshot.representatives.find((r) => r.id === targetArt.representativeId)
                          : null
                      if (otherRep) {
                        return (
                          <p className="text-[10px] text-amber-900 bg-amber-100/80 p-1.5 rounded border border-amber-200">
                            <strong>Aviso importante:</strong> {targetArt?.artisticName} está actualmente con <strong>{otherRep.fullName}</strong>. Un artista solo puede tener un único representante, por lo que al guardar se rescindirá el anterior y se transferirá aquí.
                          </p>
                        )
                      }
                      return null
                    })()}
                  </div>

                </div>

                <Button
                  disabled={!canManage || isPending || !repName.trim()}
                  className="w-full bg-amber-800 hover:bg-amber-900"
                  onClick={() => {
                    startTransition(async () => {
                      const payload = {
                        id: editingRepId ?? undefined,
                        fullName: repName,
                        agencyName: repAgency,
                        roleKind: repRoleKind,
                        commissionPercent: Number(repCommission) || 15,
                        canDiscussMoneyDirectly: repCanDiscussMoney,
                        phone: repPhone || null,
                        email: repEmail || null,
                        countryCode: repCountryCode,
                        countryName: repCountryName || getCountryNameByCode(repCountryCode),
                        city: repCity,
                        streetAddress: repStreetAddress || null,
                        postalCode: repPostalCode || null,
                        notes: repNotes || null,
                        representedArtistIds: repSelectedArtistIds,
                        artistAssignments: repSelectedArtistIds.map((artistId) => {
                          const d = repArtistDetails[artistId]
                          return {
                            artistId,
                            commissionPercent: d?.commissionPercent ?? 0,
                            canDiscussMoneyDirectly: d?.canDiscussMoneyDirectly ?? null,
                            mutualAgreementConfirmed: d?.mutualAgreementConfirmed ?? true,
                          }
                        }),
                        mutualAgreementConfirmed: repMutualAgreement,
                      }
                      if (editingRepId) {
                        await updateRepresentativeAction(payload)
                        setFeedback(`Representante «${repName}» actualizado con ${repSelectedArtistIds.length} artista(s) representados.`)
                      } else {
                        await createRepresentativeAction(payload)
                        setFeedback(`Representante «${repName}» dado de alta con ${repSelectedArtistIds.length} artista(s) representados.`)
                        if (appliedRepsSearch === null) {
                          setAppliedRepsSearch("")
                        }
                      }
                      resetRepForm()
                      router.refresh()
                    })
                  }}
                >
                  {editingRepId ? "Guardar Cambios" : "Dar de Alta Representante"}
                </Button>
                    <DialogFooter className="pt-2">
                      <Button type="button" variant="outline" onClick={resetRepForm}>
                        Cancelar
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}

          {/* ─── SUB-PESTAÑA b.3: SALAS, ATENEOS Y ADMÓN. (Diseño limpio: Buscar, Limpiar, Altas, Edición y Borrado) ─── */}
          {maintSubTab === "salas_ateneos" && (
            <div className="space-y-4">
              <SearchToolbar
                value={searchVenues}
                onChange={setSearchVenues}
                onSearch={handleSearchVenues}
                onClear={handleClearVenues}
                canClear={searchVenues.length > 0 || appliedVenuesSearch !== null}
                placeholder="Buscar sala, tablao, ateneo o ayuntamiento..."
                countLabel={
                  appliedVenuesSearch === null
                    ? `0 de ${snapshot.venues.length} salas/entidades`
                    : `${filteredVenues.length} de ${snapshot.venues.length} salas/entidades`
                }
                actionSlot={
                  <Button
                    type="button"
                    size="sm"
                    disabled={!canManage}
                    onClick={openNewVenueModal}
                    className="bg-amber-800 text-white hover:bg-amber-900"
                  >
                    <Plus className="size-4" />
                    Nueva Sala / Entidad
                  </Button>
                }
              />

              {appliedVenuesSearch === null ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  Escribe un texto (por ejemplo nombre, tipo, ciudad o responsable) y pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> para desplegar los resultados, o pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> con el campo vacío para ver todas las salas/entidades.
                </div>
              ) : filteredVenues.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  <p>
                    No se encontraron salas o entidades que coincidan con{" "}
                    <strong className="text-stone-900">«{appliedVenuesSearch.trim()}»</strong>.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleClearVenues}
                    className="mt-3"
                  >
                    Limpiar búsqueda
                  </Button>
                </div>
              ) : null}

              <div className="space-y-3">

                {filteredVenues.map((v) => {
                  const venueContacts = (snapshot.venueContacts ?? []).filter((c) => c.venueId === v.id)
                  const isVenueContactsExpanded = expandedVenueIdForContacts === v.id
                  return (
                  <div
                    key={v.id}
                    className={`rounded-xl border bg-white p-4 shadow-xs ${
                      editingVenueId === v.id ? "ring-2 ring-amber-600" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-stone-900">{v.name}</h4>
                          <Badge className="bg-amber-100 text-amber-900">
                            {VENUE_KIND_LABELS[v.kind as VenueKind] ?? v.kind}
                          </Badge>
                          <Badge variant="outline">Aforo: {v.capacity}</Badge>
                          <Badge variant="outline">Presupuesto: {v.typicalBudgetEur} €</Badge>
                        </div>
                        <p className="mt-1 text-xs text-stone-500">
                          {[
                            v.streetAddress || v.address,
                            v.postalCode,
                            v.city,
                            `${v.countryName || getCountryNameByCode(v.countryCode)} (${v.countryCode || "ES"})`,
                          ]
                            .filter(Boolean)
                            .join(", ")}{" "}
                          · Programación: {v.programmerName || "General"} ·{" "}
                          {v.email || "Sin email"} · {v.phone || "Sin tel."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant={isVenueContactsExpanded ? "default" : "outline"}
                          className="h-8 gap-1 text-xs"
                          onClick={() =>
                            setExpandedVenueIdForContacts(isVenueContactsExpanded ? null : v.id)
                          }
                        >
                          <UserCheck className="size-3.5" /> Contactos ({venueContacts.length})
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 text-xs"
                          onClick={() => loadVenueForEdit(v)}
                        >
                          <Edit3 className="size-3.5" /> Modificar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!canManage || isPending}
                          className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                          onClick={() => {
                            const venueConcerts = snapshot.concerts.filter((c) => c.venueId === v.id)
                            const venueServices = snapshot.catalogServices.filter((s) => s.venueId === v.id)

                            setDeletionConfirm({
                              title: "¿Confirmar baja de la sala o entidad programadora?",
                              entityName: v.name,
                              description: "Se eliminará la sala/ateneo del catálogo. Para evitar registros huérfanos, los conciertos y servicios programados se desvincularán manteniendo su fecha e información:",
                              warnings: [
                                venueConcerts.length > 0
                                  ? `Hay ${venueConcerts.length} conciertos programados en este espacio: quedarán sin sala asignada (pendiente de fijar lugar).`
                                  : "No hay conciertos pendientes en este espacio.",
                                venueServices.length > 0
                                  ? `Se desvincularán ${venueServices.length} servicios de agenda asociados.`
                                  : "No tiene servicios asociados en agenda.",
                              ],
                              onConfirm: async () => {
                                await deleteVenueAction(v.id)
                                if (editingVenueId === v.id) resetVenueForm()
                                setFeedback(`Sala/entidad «${v.name}» eliminada.`)
                                router.refresh()
                              },
                            })
                          }}
                        >
                          <Trash2 className="size-3.5" /> Baja
                        </Button>
                      </div>
                    </div>

                    {/* Desplegable Master / Detail: contactossalas */}
                    {isVenueContactsExpanded && (
                      <div className="mt-3 space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-amber-950">
                            Contactos de la Sala (contactossalas) · {v.name}
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 text-xs bg-amber-800 hover:bg-amber-900 text-white"
                            disabled={!canManage}
                            onClick={() => {
                              resetVenueContactForm(v.id)
                              setIsVenueContactModalOpen(true)
                            }}
                          >
                            <Plus className="size-3 mr-1" /> Añadir contacto
                          </Button>
                        </div>
                        {venueContacts.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-amber-200 bg-white p-3 text-center text-xs text-stone-500">
                            Sin contactos registrados para esta sala. Pulsa «Añadir contacto» para crear uno.
                          </div>
                        ) : (
                          <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-stone-100 text-[11px] text-stone-600">
                                <tr>
                                  <th className="px-2.5 py-1.5 font-semibold">Cargo</th>
                                  <th className="px-2.5 py-1.5 font-semibold">Nombre y apellidos</th>
                                  <th className="px-2.5 py-1.5 font-semibold">Móvil</th>
                                  <th className="px-2.5 py-1.5 font-semibold">Email</th>
                                  <th className="px-2.5 py-1.5 font-semibold">Texto libre</th>
                                  <th className="px-2.5 py-1.5 text-right font-semibold">Acciones</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100">
                                {venueContacts.map((vc) => (
                                  <tr key={vc.id} className="hover:bg-stone-50">
                                    <td className="px-2.5 py-1.5 text-stone-700">{vc.cargo || "—"}</td>
                                    <td className="px-2.5 py-1.5 font-semibold text-stone-900">
                                      {vc.nombreApellidos}
                                    </td>
                                    <td className="px-2.5 py-1.5 text-stone-600">{vc.movil || "—"}</td>
                                    <td className="px-2.5 py-1.5 text-stone-600">{vc.email || "—"}</td>
                                    <td className="px-2.5 py-1.5 text-stone-600 max-w-[220px] truncate" title={vc.textoLibre}>
                                      {vc.textoLibre || "—"}
                                    </td>
                                    <td className="px-2.5 py-1.5 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-1">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          className="h-6 px-2 text-[11px]"
                                          onClick={() => loadVenueContactForEdit(vc)}
                                        >
                                          Editar
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          className="h-6 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                                          disabled={!canManage || isPending}
                                          onClick={() => {
                                            startTransition(async () => {
                                              await deleteVenueContactAction(vc.id)
                                              setFeedback(`Contacto «${vc.nombreApellidos}» eliminado.`)
                                              router.refresh()
                                            })
                                          }}
                                        >
                                          Borrar
                                        </Button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  )
                })}
              </div>

              {/* Modal Alta / Modificación de Sala / Entidad */}
              <Dialog
                open={isVenueModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetVenueForm()
                  else setIsVenueModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-2xl sm:p-6 lg:max-w-4xl xl:max-w-5xl">
                  <DialogHeader>
                    <DialogTitle>
                      {editingVenueId
                        ? "Modificar Sala / Ateneo / Admón."
                        : "Alta de Sala, Ateneo o Ayuntamiento"}
                    </DialogTitle>
                    <DialogDescription>
                      Completa los datos de la sala o entidad programadora.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="min-w-0 space-y-4">

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="sm:col-span-2 lg:col-span-2">
                    <Label>Nombre de la sala o entidad *</Label>
                    <Input value={venueName} onChange={(e) => setVenueName(e.target.value)} />
                  </div>
                  <div>
                    <Label>Tipo</Label>
                    <select
                      className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                      value={venueKind}
                      onChange={(e) => setVenueKind(e.target.value)}
                    >
                      <optgroup label="Tipos base (Flamenco)">
                        {Object.entries(VENUE_KIND_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </optgroup>
                      {snapshot.activityTypes.length > 0 && (
                        <optgroup label="Tipos / Actividades añadidos">
                          {Array.from(
                            new Set(
                              snapshot.activityTypes.flatMap((t) => [
                                t.nombre,
                                ...(Array.isArray(t.tiposNegocio) ? t.tiposNegocio : []),
                              ]),
                            ),
                          )
                            .filter((label) => !(label in VENUE_KIND_LABELS))
                            .map((label) => (
                              <option key={label} value={label}>
                                {label}
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {!(venueKind in VENUE_KIND_LABELS) &&
                        !snapshot.activityTypes.some(
                          (t) =>
                            t.nombre === venueKind ||
                            (Array.isArray(t.tiposNegocio) && t.tiposNegocio.includes(venueKind)),
                        ) && <option value={venueKind}>{venueKind}</option>}
                    </select>
                  </div>
                  <div>
                    <Label>País normalizado (ISO)</Label>
                    <select
                      className="w-full rounded-md border px-3 py-2 text-sm bg-white"
                      value={venueCountryCode}
                      onChange={(e) => {
                        const code = e.target.value
                        setVenueCountryCode(code)
                        setVenueCountryName(getCountryNameByCode(code))
                      }}
                    >
                      {NORMALIZED_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>País (descripción)</Label>
                    <Input
                      value={venueCountryName}
                      onChange={(e) => setVenueCountryName(e.target.value)}
                      placeholder="España"
                    />
                  </div>
                  <div>
                    <Label>Ciudad</Label>
                    <Input value={venueCity} onChange={(e) => setVenueCity(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <Label>Calle y número</Label>
                    <Input
                      value={venueStreetAddress}
                      onChange={(e) => setVenueStreetAddress(e.target.value)}
                      placeholder="Ej. Calle de Echegaray, 14"
                    />
                  </div>
                  <div>
                    <Label>Código postal</Label>
                    <Input
                      value={venuePostalCode}
                      onChange={(e) => setVenuePostalCode(e.target.value)}
                      maxLength={20}
                      placeholder="Ej. 28014"
                    />
                  </div>
                  <div>
                    <Label>Aforo</Label>
                    <Input
                      type="number"
                      value={venueCapacity}
                      onChange={(e) => setVenueCapacity(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Presupuesto habitual (€)</Label>
                    <Input
                      type="number"
                      value={venueBudget}
                      onChange={(e) => setVenueBudget(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-1">
                    <Label>Responsable de Programación</Label>
                    <Input
                      value={venueProgrammer}
                      onChange={(e) => setVenueProgrammer(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Email</Label>
                    <Input value={venueEmail} onChange={(e) => setVenueEmail(e.target.value)} />
                  </div>
                  <div>
                    <Label>Teléfono</Label>
                    <Input value={venuePhone} onChange={(e) => setVenuePhone(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <Label>Web oficial</Label>
                    <Input value={venueWeb} onChange={(e) => setVenueWeb(e.target.value)} />
                  </div>
                </div>

                {/* Master / Detail: Contactos de la Sala (contactossalas) */}
                <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label className="text-xs font-bold text-amber-950">
                      Contactos de la Sala (contactossalas) · ({venueContactsDraft.length})
                    </Label>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 text-xs bg-amber-800 hover:bg-amber-900 text-white"
                      onClick={() =>
                        setVenueContactsDraft((prev) => [
                          ...prev,
                          { cargo: "", nombreApellidos: "", movil: "", email: "", textoLibre: "" },
                        ])
                      }
                    >
                      <Plus className="size-3 mr-1" /> Añadir contacto
                    </Button>
                  </div>

                  {venueContactsDraft.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-stone-300 bg-white p-2.5 text-center text-xs italic text-stone-500">
                      Sin contactos en esta sala. Pulsa «Añadir contacto» para añadir uno.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-100 text-[11px] text-stone-700">
                          <tr>
                            <th className="px-2 py-1.5 font-semibold">Cargo</th>
                            <th className="px-2 py-1.5 font-semibold">Nombre y apellidos *</th>
                            <th className="px-2 py-1.5 font-semibold">Móvil</th>
                            <th className="px-2 py-1.5 font-semibold">Email</th>
                            <th className="px-2 py-1.5 font-semibold">Texto libre</th>
                            <th className="px-2 py-1.5 text-right font-semibold">Quitar</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {venueContactsDraft.map((row, idx) => (
                            <tr key={idx} className="align-top">
                              <td className="p-1.5 min-w-[120px]">
                                <Input
                                  value={row.cargo}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    setVenueContactsDraft((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, cargo: val } : item)),
                                    )
                                  }}
                                  placeholder="Programador"
                                  className="h-7 text-xs"
                                />
                              </td>
                              <td className="p-1.5 min-w-[160px]">
                                <Input
                                  value={row.nombreApellidos}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    setVenueContactsDraft((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, nombreApellidos: val } : item,
                                      ),
                                    )
                                  }}
                                  placeholder="Nombre y apellidos"
                                  className="h-7 text-xs"
                                />
                              </td>
                              <td className="p-1.5 min-w-[120px]">
                                <Input
                                  value={row.movil}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    setVenueContactsDraft((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, movil: val } : item)),
                                    )
                                  }}
                                  placeholder="+34 6..."
                                  className="h-7 text-xs"
                                />
                              </td>
                              <td className="p-1.5 min-w-[160px]">
                                <Input
                                  value={row.email}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    setVenueContactsDraft((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, email: val } : item)),
                                    )
                                  }}
                                  placeholder="correo@sala.es"
                                  className="h-7 text-xs"
                                />
                              </td>
                              <td className="p-1.5 min-w-[180px]">
                                <Input
                                  value={row.textoLibre}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    setVenueContactsDraft((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, textoLibre: val } : item,
                                      ),
                                    )
                                  }}
                                  placeholder="Notas / observaciones"
                                  className="h-7 text-xs"
                                />
                              </td>
                              <td className="p-1.5 text-right">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs text-rose-700 hover:bg-rose-50"
                                  onClick={() =>
                                    setVenueContactsDraft((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <Button
                  disabled={!canManage || isPending || !venueName.trim()}
                  className="w-full bg-amber-800 hover:bg-amber-900"
                  onClick={() => {
                    startTransition(async () => {
                      const cleanContacts = venueContactsDraft
                        .filter((c) => c.nombreApellidos.trim().length > 0)
                        .map((c) => ({
                          cargo: c.cargo.trim(),
                          nombreApellidos: c.nombreApellidos.trim(),
                          movil: c.movil.trim() || null,
                          email: c.email.trim() || null,
                          textoLibre: c.textoLibre.trim(),
                        }))
                      const payload = {
                        id: editingVenueId ?? undefined,
                        name: venueName,
                        kind: venueKind,
                        countryCode: venueCountryCode,
                        countryName: venueCountryName || getCountryNameByCode(venueCountryCode),
                        country: venueCountryName || getCountryNameByCode(venueCountryCode),
                        city: venueCity,
                        province: venueCity,
                        streetAddress: venueStreetAddress || null,
                        address: venueStreetAddress || null,
                        postalCode: venuePostalCode || null,
                        capacity: Number(venueCapacity) || 180,
                        typicalBudgetEur: Number(venueBudget) || 2200,
                        programmerName: venueProgrammer || null,
                        email: venueEmail || null,
                        phone: venuePhone || null,
                        websiteUrl: venueWeb || null,
                        notes: venueNotes || null,
                        contacts: cleanContacts,
                      }
                      if (editingVenueId) {
                        await updateVenueAction(payload)
                        setFeedback(`Sala «${venueName}» actualizada.`)
                      } else {
                        await createVenueAction(payload)
                        setFeedback(`Sala «${venueName}» dada de alta.`)
                        if (appliedVenuesSearch === null) {
                          setAppliedVenuesSearch("")
                        }
                      }
                      resetVenueForm()
                      router.refresh()
                    })
                  }}
                >
                  {editingVenueId ? "Guardar Cambios de Sala" : "Dar de Alta Sala / Entidad"}
                </Button>
                    <DialogFooter className="pt-2">
                      <Button type="button" variant="outline" onClick={resetVenueForm}>
                        Cancelar
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Modal individual de contacto de sala (contactossalas) */}
              <Dialog
                open={isVenueContactModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetVenueContactForm(vcVenueId)
                  else setIsVenueContactModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-xl sm:p-6">
                  <DialogHeader>
                    <DialogTitle>
                      {editingVenueContactId ? "Editar Contacto de Sala" : "Añadir Contacto de Sala"}
                    </DialogTitle>
                    <DialogDescription>
                      Registro de detalle en la tabla contactossalas.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="min-w-0 space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Cargo</Label>
                        <Input
                          value={vcCargo}
                          onChange={(e) => setVcCargo(e.target.value)}
                          placeholder="Ej. Director artístico / Programador"
                        />
                      </div>
                      <div>
                        <Label>Nombre y apellidos *</Label>
                        <Input
                          value={vcNombreApellidos}
                          onChange={(e) => setVcNombreApellidos(e.target.value)}
                          placeholder="Ej. Laura Gómez Pérez"
                        />
                      </div>
                      <div>
                        <Label>Móvil</Label>
                        <Input
                          value={vcMovil}
                          onChange={(e) => setVcMovil(e.target.value)}
                          placeholder="+34 6..."
                        />
                      </div>
                      <div>
                        <Label>Email</Label>
                        <Input
                          value={vcEmail}
                          onChange={(e) => setVcEmail(e.target.value)}
                          placeholder="contacto@sala.es"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label>Texto libre</Label>
                        <Textarea
                          rows={3}
                          value={vcTextoLibre}
                          onChange={(e) => setVcTextoLibre(e.target.value)}
                          placeholder="Notas, horarios preferidos, observaciones..."
                        />
                      </div>
                    </div>
                    <DialogFooter className="pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => resetVenueContactForm(vcVenueId)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        disabled={!canManage || isPending || !vcNombreApellidos.trim() || !vcVenueId}
                        className="bg-amber-800 hover:bg-amber-900 text-white"
                        onClick={() => {
                          startTransition(async () => {
                            if (editingVenueContactId) {
                              await updateVenueContactAction({
                                id: editingVenueContactId,
                                cargo: vcCargo.trim(),
                                nombreApellidos: vcNombreApellidos.trim(),
                                movil: vcMovil.trim() || null,
                                email: vcEmail.trim() || null,
                                textoLibre: vcTextoLibre.trim(),
                              })
                              setFeedback(`Contacto «${vcNombreApellidos}» actualizado.`)
                            } else {
                              await createVenueContactAction({
                                venueId: vcVenueId,
                                cargo: vcCargo.trim(),
                                nombreApellidos: vcNombreApellidos.trim(),
                                movil: vcMovil.trim() || null,
                                email: vcEmail.trim() || null,
                                textoLibre: vcTextoLibre.trim(),
                              })
                              setFeedback(`Contacto «${vcNombreApellidos}» añadido a la sala.`)
                            }
                            resetVenueContactForm(vcVenueId)
                            router.refresh()
                          })
                        }}
                      >
                        {editingVenueContactId ? "Guardar Cambios" : "Guardar Contacto"}
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}

          {/* ─── SUB-PESTAÑA b.4: SERVICIOS Y ACTIVIDADES UNIFICADOS (Diseño limpio: Buscar, Limpiar, Altas, Edición y Borrado) ─── */}
          {maintSubTab === "servicios_agenda" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
                <strong>Fuente Única de Verdad (equivalente a crm_salvadora):</strong> Todos los servicios y eventos de esta lista están integrados en la <strong>Agenda (/agenda)</strong> y se publican en tiempo real en <code>/api/widget/services</code> para la Landing, WhatsApp, Telegram, VAPI y Correo.
              </div>

              <SearchToolbar
                value={searchCatalogServices}
                onChange={setSearchCatalogServices}
                onSearch={handleSearchCatalogServices}
                onClear={handleClearCatalogServices}
                canClear={searchCatalogServices.length > 0 || appliedCatalogServicesSearch !== null}
                placeholder="Buscar servicio o actividad por nombre, categoría o fechas..."
                countLabel={
                  appliedCatalogServicesSearch === null
                    ? `0 de ${snapshot.catalogServices.length} servicios`
                    : `${filteredCatalogServices.length} de ${snapshot.catalogServices.length} servicios`
                }
                actionSlot={
                  <Button
                    type="button"
                    size="sm"
                    disabled={!canManage}
                    onClick={openNewCatalogServiceModal}
                    className="bg-amber-800 text-white hover:bg-amber-900"
                  >
                    <Plus className="size-4" />
                    Nuevo Servicio / Actividad
                  </Button>
                }
              />

              {appliedCatalogServicesSearch === null ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  Escribe un texto (por ejemplo nombre, categoría o fechas) y pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> para desplegar los resultados, o pulsa{" "}
                  <strong className="text-stone-900">Buscar</strong> con el campo vacío para ver todos los servicios y actividades.
                </div>
              ) : filteredCatalogServices.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
                  <p>
                    No se encontraron servicios o actividades que coincidan con{" "}
                    <strong className="text-stone-900">«{appliedCatalogServicesSearch.trim()}»</strong>.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleClearCatalogServices}
                    className="mt-3"
                  >
                    Limpiar búsqueda
                  </Button>
                </div>
              ) : null}

              <div className="space-y-3">

                {filteredCatalogServices.map((svc) => (
                  <div
                    key={svc.id}
                    className={`rounded-xl border bg-white p-4 shadow-xs space-y-2 ${
                      editingCatalogServiceId === svc.id ? "ring-2 ring-amber-600" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-stone-900">{svc.name}</h4>
                          <Badge className="bg-amber-100 text-amber-900">
                            {svc.category || "General"}
                          </Badge>
                          <Badge variant="outline">
                            {svc.serviceType === "event" ? "Evento / Concierto" : "Cita Recurrente"}
                          </Badge>
                          <Badge variant="outline">
                            {svc.sinpreciodefinitivo
                              ? svc.textosinpreciodefinitivo || "Precio a consultar"
                              : `${svc.price ?? 0} €`}
                          </Badge>
                          {svc.sinfechadefinitiva && (
                            <Badge className="bg-purple-700 text-white">
                              Reserva Provisional (Sin fecha fija)
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-stone-600">
                          {svc.description || svc.descriptionForAgent}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 text-xs"
                          onClick={() => loadCatalogServiceForEdit(svc)}
                        >
                          <Edit3 className="size-3.5" /> Modificar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!canManage || isPending}
                          className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                          onClick={() => {
                            setDeletionConfirm({
                              title: "¿Confirmar baja del servicio de catálogo y agenda?",
                              entityName: svc.name,
                              description: "El servicio y sus asignaciones de recursos serán eliminados permanentemente del sistema:",
                              warnings: [
                                `Categoría: ${svc.category}`,
                                `Duración: ${svc.durationMin} min · Precio: ${svc.sinpreciodefinitivo ? svc.textosinpreciodefinitivo || "A consultar" : `${svc.price ?? 0} €`}`,
                                "Dejará de estar disponible para reservas en la Agenda, Landing Web, Agente IA y WhatsApp.",
                              ],
                              onConfirm: async () => {
                                await deleteCatalogServiceAction(svc.id)
                                if (editingCatalogServiceId === svc.id) resetCatalogServiceForm()
                                setFeedback(`Servicio «${svc.name}» eliminado de Agenda y Landing.`)
                                router.refresh()
                              },
                            })
                          }}
                        >
                          <Trash2 className="size-3.5" /> Baja
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 text-[11px] text-stone-500">
                      <span>⏱ {svc.durationMin} min</span>
                      <span>📅 {svc.eventDatesText || svc.scheduleText || "Según agenda"}</span>
                      <span>👥 Aforo/Plazas: {svc.minPeople} - {svc.maxPeople}</span>
                      {svc.flyerUrl && (
                        <a
                          href={svc.flyerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-amber-800 underline"
                        >
                          Ver Flyer
                        </a>
                      )}
                      {svc.videoUrl && (
                        <a
                          href={svc.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-amber-800 underline"
                        >
                          Ver Vídeo
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Modal Alta / Modificación de Servicio / Actividad en Agenda y Landing */}
              <Dialog
                open={isCatalogServiceModalOpen}
                onOpenChange={(open) => {
                  if (!open) resetCatalogServiceForm()
                  else setIsCatalogServiceModalOpen(true)
                }}
              >
                <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-2xl sm:p-6 lg:max-w-4xl xl:max-w-5xl">
                  <DialogHeader>
                    <DialogTitle>
                      {editingCatalogServiceId
                        ? "Modificar Servicio / Actividad (Agenda + Landing)"
                        : "Alta de Servicio / Actividad en Agenda y Landing"}
                    </DialogTitle>
                    <DialogDescription>
                      Los cambios se sincronizan con la Agenda (/agenda), la Landing Web y el Agente Único.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="min-w-0 space-y-4">

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label>Nombre del servicio o actividad *</Label>
                    <Input
                      value={svcName}
                      onChange={(e) => setSvcName(e.target.value)}
                      placeholder="Ej. Recital Flamenco o Reunión de Contratación"
                    />
                  </div>
                  <div>
                    <Label>Categoría en Landing</Label>
                    <Input
                      value={svcCategory}
                      onChange={(e) => setSvcCategory(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Tipo en Agenda</Label>
                    <select
                      className="w-full rounded-md border px-3 py-2 text-sm"
                      value={svcType}
                      onChange={(e) => setSvcType(e.target.value as "event" | "recurring")}
                    >
                      <option value="event">Evento / Concierto / Viaje</option>
                      <option value="recurring">Cita Recurrente (Horario semanal)</option>
                    </select>
                  </div>
                  <div>
                    <Label>Duración (min)</Label>
                    <Input
                      type="number"
                      value={svcDuration}
                      onChange={(e) => setSvcDuration(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Precio (€)</Label>
                    <Input
                      type="number"
                      value={svcPrice}
                      onChange={(e) => setSvcPrice(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Texto de fechas / convocatoria</Label>
                    <Input
                      value={svcEventDatesText}
                      onChange={(e) => setSvcEventDatesText(e.target.value)}
                      placeholder="Ej. Sábado 21 de Noviembre · 20:30 h"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Horario / Turnos</Label>
                    <Input
                      value={svcScheduleText}
                      onChange={(e) => setSvcScheduleText(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
                      <input
                        type="checkbox"
                        checked={svcSinFecha}
                        onChange={(e) => setSvcSinFecha(e.target.checked)}
                      />
                      Sin fecha definitiva (Admite reserva provisional con aviso al confirmar)
                    </label>
                  </div>
                  {svcSinFecha && (
                    <div className="sm:col-span-2">
                      <Label>Texto reserva sin fecha definitiva</Label>
                      <Input
                        value={svcTextoSinFecha}
                        onChange={(e) => setSvcTextoSinFecha(e.target.value)}
                      />
                    </div>
                  )}
                  <div>
                    <Label>URL Flyer (/api/media/stream/...)</Label>
                    <Input
                      value={svcFlyerUrl}
                      onChange={(e) => setSvcFlyerUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>URL Vídeo (/api/media/stream/...)</Label>
                    <Input
                      value={svcVideoUrl}
                      onChange={(e) => setSvcVideoUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Quórum mín. personas</Label>
                    <Input
                      type="number"
                      value={svcMinPeople}
                      onChange={(e) => setSvcMinPeople(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Capacidad máx. personas</Label>
                    <Input
                      type="number"
                      value={svcMaxPeople}
                      onChange={(e) => setSvcMaxPeople(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Descripción completa (Landing + Agente Único)</Label>
                    <Textarea
                      rows={2}
                      value={svcDescription}
                      onChange={(e) => setSvcDescription(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Texto específico / Condiciones</Label>
                    <Input
                      value={svcTextoEspecifico}
                      onChange={(e) => setSvcTextoEspecifico(e.target.value)}
                    />
                  </div>
                </div>

                <Button
                  disabled={!canManage || isPending || !svcName.trim()}
                  className="w-full bg-amber-800 hover:bg-amber-900"
                  onClick={() => {
                    startTransition(async () => {
                      await upsertCatalogServiceAction({
                        id: editingCatalogServiceId,
                        name: svcName,
                        category: svcCategory,
                        serviceType: svcType,
                        durationMin: Number(svcDuration) || 80,
                        price: Number(svcPrice) || 0,
                        description: svcDescription,
                        eventDatesText: svcEventDatesText || null,
                        scheduleText: svcScheduleText || null,
                        sinfechadefinitiva: svcSinFecha,
                        textosinfechadefinitiva: svcTextoSinFecha || null,
                        sinpreciodefinitivo: svcSinPrecio,
                        textosinpreciodefinitivo: svcTextoSinPrecio || null,
                        textoespecifico: svcTextoEspecifico || null,
                        flyerUrl: svcFlyerUrl || null,
                        videoUrl: svcVideoUrl || null,
                        minPeople: Number(svcMinPeople) || 1,
                        maxPeople: Number(svcMaxPeople) || 120,
                        active: true,
                        artistId: svcArtistId || null,
                        venueId: svcVenueId || null,
                      })
                      setFeedback(
                        `Servicio «${svcName}» guardado y sincronizado en Agenda, Landing y Agente Único.`,
                      )
                      if (appliedCatalogServicesSearch === null) {
                        setAppliedCatalogServicesSearch("")
                      }
                      resetCatalogServiceForm()
                      router.refresh()
                    })
                  }}
                >
                  {editingCatalogServiceId
                    ? "Guardar Cambios en Agenda y Landing"
                    : "Crear Servicio en Agenda y Landing"}
                </Button>
                    <DialogFooter className="pt-2">
                      <Button type="button" variant="outline" onClick={resetCatalogServiceForm}>
                        Cancelar
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}

          {/* ─── SUB-PESTAÑA b.5: CATÁLOGO PACKS DIGITALES + AGENTE ÚNICO + PASARELA WHATSAPP (EVOLUTION / YCLOUD / META) ─── */}
          {maintSubTab === "servicios_digitales_y_pasarela" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-xl border bg-white p-5 shadow-xs lg:col-span-6">
                <Badge className="bg-emerald-700 text-white">
                  Pasarela WhatsApp Multiproveedor (Estilo crm_salvadora)
                </Badge>
                <h3 className="text-base font-bold text-stone-900">
                  Selector de Proveedor WhatsApp: Evolution API (Actual) → YCloud / Meta (Paso 2)
                </h3>
                <p className="text-xs text-stone-600">
                  Igual que en <code>crm_salvadora</code>, el canal de WhatsApp trabaja hoy con <strong>Evolution API</strong> y está preparado para conmutar a <strong>YCloud</strong> o <strong>Meta Directo</strong> sin tocar los agentes ni la Agenda. En Instagram se publica el enlace a la Landing Web para despertar reservas hacia estos canales.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>Proveedor activo de WhatsApp</Label>
                    <select
                      className="w-full rounded-md border px-3 py-2 text-sm font-semibold"
                      value={waProvider}
                      onChange={(e) =>
                        setWaProvider(e.target.value as "evolution" | "ycloud" | "meta")
                      }
                    >
                      <option value="evolution">Evolution API (Activo · Como en Salvadora)</option>
                      <option value="ycloud">YCloud (Coexistencia · Paso 2)</option>
                      <option value="meta">Meta Cloud API Oficial (Paso 2)</option>
                    </select>
                  </div>
                  <div>
                    <Label>Número WhatsApp de Reservas</Label>
                    <Input value={waNumber} onChange={(e) => setWaNumber(e.target.value)} />
                  </div>

                  {waProvider === "evolution" && (
                    <>
                      <div className="sm:col-span-2">
                        <Label>Evolution API URL</Label>
                        <Input value={evoApiUrl} onChange={(e) => setEvoApiUrl(e.target.value)} />
                      </div>
                      <div>
                        <Label>Nombre de Instancia Evolution</Label>
                        <Input
                          value={evoInstance}
                          onChange={(e) => setEvoInstance(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>
                          Evolution API Key{" "}
                          {snapshot.whatsappGateway.maskedEvolutionApiKey
                            ? `(${snapshot.whatsappGateway.maskedEvolutionApiKey})`
                            : ""}
                        </Label>
                        <Input
                          type="password"
                          value={evoApiKey}
                          onChange={(e) => setEvoApiKey(e.target.value)}
                          placeholder="Dejar en blanco para mantener actual"
                        />
                      </div>
                    </>
                  )}

                  {waProvider === "ycloud" && (
                    <div className="sm:col-span-2">
                      <Label>YCloud API Key</Label>
                      <Input
                        type="password"
                        value={ycloudApiKey}
                        onChange={(e) => setYcloudApiKey(e.target.value)}
                        placeholder="Clave secreta de YCloud"
                      />
                    </div>
                  )}

                  {waProvider === "meta" && (
                    <>
                      <div>
                        <Label>Meta Phone Number ID</Label>
                        <Input
                          value={metaPhoneId}
                          onChange={(e) => setMetaPhoneId(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Meta WABA ID</Label>
                        <Input
                          value={metaWabaId}
                          onChange={(e) => setMetaWabaId(e.target.value)}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label>Meta Access Token Permanente</Label>
                        <Input
                          type="password"
                          value={metaToken}
                          onChange={(e) => setMetaToken(e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
                      <input
                        type="checkbox"
                        checked={emailAutoBookingEnabled}
                        onChange={(e) => setEmailAutoBookingEnabled(e.target.checked)}
                      />
                      Activar Evaluador IA de Auto-Reservas en Correo Entrante (AUTO_BOOKING)
                    </label>
                  </div>
                </div>

                <Button
                  disabled={!canManage || isPending}
                  className="w-full bg-amber-800 hover:bg-amber-900"
                  onClick={() => {
                    startTransition(async () => {
                      await updateWhatsappGatewayAction({
                        provider: waProvider,
                        whatsappNumber: waNumber,
                        evolutionApiUrl: evoApiUrl,
                        evolutionInstanceName: evoInstance,
                        evolutionApiKey: evoApiKey || null,
                        ycloudApiKey: ycloudApiKey || null,
                        metaPhoneNumberId: metaPhoneId || null,
                        metaWabaId: metaWabaId || null,
                        metaAccessToken: metaToken || null,
                        emailAutoBookingEnabled,
                      })
                      setFeedback(
                        `Pasarela WhatsApp (${waProvider.toUpperCase()}) y número ${waNumber} actualizados.`,
                      )
                      router.refresh()
                    })
                  }}
                >
                  Guardar Configuración de Pasarela Omnicanal
                </Button>
              </div>

              {/* Agente Único + Catálogo de Packs Digitales */}
              <div className="space-y-4 rounded-xl border bg-white p-5 shadow-xs lg:col-span-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Badge className="bg-amber-800 text-white">
                      Agente Único Sincronizado (Cero Duplicidad)
                    </Badge>
                    <h3 className="mt-1 text-base font-bold text-stone-900">
                      {snapshot.unifiedAgent?.name ||
                        "Agente Único de Atención y Reservas · Soniquete Flamenco"}
                    </h3>
                  </div>
                  <Link href="/agentes">
                    <Button size="sm" variant="outline">
                      Ver en Agentes
                    </Button>
                  </Link>
                </div>

                <p className="text-xs text-stone-600">
                  En lugar de mantener varios agentes con instrucciones repetidas, este único agente lee en vivo la tabla unificada de Servicios, Conciertos e Intérpretes y atiende simultáneamente Landing, WhatsApp, Telegram, VAPI y Email:
                </p>

                <pre className="max-h-48 overflow-auto rounded-lg border bg-stone-900 p-3 text-[11px] text-amber-100 whitespace-pre-wrap">
                  {snapshot.unifiedAgent?.instructions ||
                    "Catálogo unificado sincronizado con la Agenda."}
                </pre>

                <div className="border-t pt-3 space-y-2">
                  <p className="text-xs font-bold text-stone-900">
                    Plantillas Maestras de Packs de Servicios Digitales para Artistas:
                  </p>
                  <div className="grid gap-2">
                    {snapshot.digitalPackPresets.map((preset) => (
                      <div
                        key={preset.packName}
                        className="rounded-lg border bg-stone-50 p-2.5 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold text-stone-900">{preset.packName}</p>
                          <p className="text-[11px] text-stone-600">{preset.description}</p>
                        </div>
                        <Badge variant="outline">
                          Alta {preset.setupFeeEur} € · {preset.monthlyFeeEur} €/mes
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
          SECCIÓN c) CONCIERTOS, EVENTOS Y RESERVAS PROVISIONALES (Búsqueda + ABM + Quórum + Aviso + Contratos)
      ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */}
      {mainSection === "c_conciertos" && (
        <div className="space-y-4">
          <SearchToolbar
            value={searchConcerts}
            onChange={setSearchConcerts}
            onSearch={handleSearchConcerts}
            onClear={handleClearConcerts}
            canClear={searchConcerts.length > 0 || appliedConcertsSearch !== null}
            placeholder="Buscar concierto, viaje flamenco, conferencia, intérprete o sala..."
            countLabel={
              appliedConcertsSearch === null
                ? `0 de ${snapshot.concerts.length} eventos`
                : `${filteredConcerts.length} de ${snapshot.concerts.length} eventos`
            }
            actionSlot={
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canManage}
                  onClick={() => setIsProvisionalModalOpen(true)}
                >
                  <Plus className="size-4" />
                  Reserva Provisional
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!canManage}
                  onClick={openNewConcertModal}
                  className="bg-amber-800 text-white hover:bg-amber-900"
                >
                  <Plus className="size-4" />
                  Nuevo Evento
                </Button>
              </>
            }
          />

          {appliedConcertsSearch === null ? (
            <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
              Escribe un texto (por ejemplo título, tipo de evento, intérprete o sala) y pulsa{" "}
              <strong className="text-stone-900">Buscar</strong> para desplegar los resultados, o pulsa{" "}
              <strong className="text-stone-900">Buscar</strong> con el campo vacío para ver todos los eventos.
            </div>
          ) : filteredConcerts.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-stone-50 p-6 text-center text-sm text-stone-600">
              <p>
                No se encontraron eventos que coincidan con{" "}
                <strong className="text-stone-900">«{appliedConcertsSearch.trim()}»</strong>.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleClearConcerts}
                className="mt-3"
              >
                Limpiar búsqueda
              </Button>
            </div>
          ) : null}

          <div className="space-y-3">

            {filteredConcerts.map((c) => {
              const artist = snapshot.artists.find((a) => a.id === c.artistId)
              const venue = snapshot.venues.find((v) => v.id === c.venueId)
              const provBookings = snapshot.provisionalBookings.filter(
                (b) => b.concertId === c.id,
              )
              const belowMin =
                c.cancelIfBelowMinAttendees &&
                c.minAttendees > 0 &&
                c.currentAttendees < c.minAttendees

              return (
                <div
                  key={c.id}
                  className={`rounded-xl border bg-white p-5 shadow-xs space-y-3 ${
                    editingConcertId === c.id ? "ring-2 ring-amber-600" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">
                          {EVENT_KIND_LABELS[c.eventKind as EventKind] ?? c.eventKind}
                        </Badge>
                        <h4 className="text-base font-bold text-stone-900">{c.title}</h4>
                        <Badge>{CONCERT_STATUS_LABELS[c.status] ?? c.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-stone-600">
                        <strong>Intérprete:</strong> {artist?.artisticName ?? "Artista"} ·{" "}
                        <strong>Lugar:</strong>{" "}
                        {c.dateAndPlaceTbd
                          ? "Fecha y lugar por definir (Reservas provisionales)"
                          : `${venue?.name ?? "Sala"} · ${new Date(c.startsAt).toLocaleDateString("es-ES")} (${c.showTime} h)`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 text-xs"
                        onClick={() => loadConcertForEdit(c)}
                      >
                        <Edit3 className="size-3.5" /> Modificar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canManage || isPending}
                        className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                        onClick={() => {
                          const concertMedia = snapshot.mediaAssets.filter((m) => m.concertId === c.id)
                          const concertServices = snapshot.catalogServices.filter((s) => s.concertId === c.id)

                          setDeletionConfirm({
                            title: "¿Confirmar baja del concierto / evento?",
                            entityName: c.title,
                            description: "El concierto será eliminado del sistema. Para evitar registros huérfanos, el sistema limpiará automáticamente todas sus relaciones dependientes:",
                            warnings: [
                              "Se cancelarán todas las reservas provisionales registradas para este evento.",
                              concertServices.length > 0
                                ? `Se eliminarán ${concertServices.length} servicios asociados en la Agenda del CRM.`
                                : "No tiene servicios directos en agenda.",
                              concertMedia.length > 0
                                ? `Se eliminarán ${concertMedia.length} piezas multimedia específicas asociadas al evento.`
                                : "No tiene piezas multimedia asociadas.",
                            ],
                            onConfirm: async () => {
                              await deleteConcertAction(c.id)
                              if (editingConcertId === c.id) resetConcertForm()
                              setFeedback(`Evento «${c.title}» y sus dependencias eliminados.`)
                              router.refresh()
                            },
                          })
                        }}
                      >
                        <Trash2 className="size-3.5" /> Baja
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-stone-600">
                    <span>💶 Caché: {c.agreedCacheEur} €</span>
                    <span>🎟 Entrada: {c.ticketPriceEur} €</span>
                    <span>🎸 Guitarra: {c.guitaristName || "Titular"}</span>
                    <span>
                      👥 Asistentes: {c.currentAttendees} / mín. {c.minAttendees}
                    </span>
                  </div>

                  {belowMin && c.status !== "cancelado" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950">
                      <span className="flex items-center gap-1.5">
                        <AlertTriangle className="size-4 text-amber-700" />
                        Quórum actual ({c.currentAttendees}) inferior al mínimo ({c.minAttendees}).
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs bg-white"
                        onClick={() => {
                          startTransition(async () => {
                            const res = await evaluateMinAttendeesAction(c.id)
                            setFeedback(res.message)
                            router.refresh()
                          })
                        }}
                      >
                        Evaluar Quórum
                      </Button>
                    </div>
                  )}

                  {(c.dateAndPlaceTbd || c.provisionalBookingsOpen || provBookings.length > 0) && (
                    <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-3 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-purple-950">
                          Reservas Provisionales ({provBookings.length})
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            className="rounded border bg-white px-2 py-1 text-xs"
                            value={confirmVenueForEventId}
                            onChange={(e) => setConfirmVenueForEventId(e.target.value)}
                          >
                            {snapshot.venues.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name}
                              </option>
                            ))}
                          </select>
                          <Input
                            type="datetime-local"
                            value={confirmDateForEventIso}
                            onChange={(e) => setConfirmDateForEventIso(e.target.value)}
                            className="h-7 w-44 bg-white text-xs"
                          />
                          <Button
                            size="sm"
                            className="h-7 bg-purple-700 text-xs hover:bg-purple-800"
                            onClick={() => {
                              startTransition(async () => {
                                const res = await notifyProvisionalBookingsAction({
                                  concertId: c.id,
                                  confirmedVenueId: confirmVenueForEventId,
                                  confirmedStartsAtIso: new Date(
                                    confirmDateForEventIso,
                                  ).toISOString(),
                                })
                                setFeedback(
                                  `Fijada fecha (${res.dateLabel}) en ${res.placeLabel}. Enviado aviso a ${res.notifiedCount} reserva(s) provisionales.`,
                                )
                                router.refresh()
                              })
                            }}
                          >
                            <BellRing className="mr-1 size-3" /> Confirmar Fecha y Avisar
                          </Button>
                        </div>
                      </div>

                      {provBookings.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between rounded border bg-white px-2.5 py-1.5"
                        >
                          <span>
                            <strong>{b.attendeeName}</strong> ({b.seats} plazas) · {b.attendeePhone} ·{" "}
                            <Badge variant="outline" className="text-[10px]">
                              {b.status}
                            </Badge>
                          </span>
                          {b.status !== "confirmada" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 text-[11px]"
                              onClick={() => {
                                startTransition(async () => {
                                  await confirmProvisionalBookingAction(b.id)
                                  setFeedback(`Reserva de ${b.attendeeName} confirmada.`)
                                  router.refresh()
                                })
                              }}
                            >
                              Confirmar
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Modal Alta/Modificación de Evento */}
          <Dialog
            open={isConcertModalOpen}
            onOpenChange={(open) => {
              if (!open) resetConcertForm()
              else setIsConcertModalOpen(true)
            }}
          >
            <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-2xl sm:p-6 lg:max-w-4xl xl:max-w-5xl">
              <DialogHeader>
                <DialogTitle>
                  {editingConcertId
                    ? "Modificar Concierto o Evento"
                    : "Alta de Concierto / Evento (Se sincroniza en Agenda)"}
                </DialogTitle>
                <DialogDescription>
                  Completa los datos del evento o concierto. Al guardar se sincronizará con la Agenda y Landing.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <Label>Tipo de Evento</Label>
                  <select
                    className="w-full rounded-md border px-3 py-2 text-sm"
                    value={eventKind}
                    onChange={(e) => setEventKind(e.target.value as EventKind)}
                  >
                    {Object.entries(EVENT_KIND_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Estado</Label>
                  <select
                    className="w-full rounded-md border px-3 py-2 text-sm"
                    value={concertStatus}
                    onChange={(e) =>
                      setConcertStatus(
                        e.target.value as
                          | "propuesta"
                          | "provisional"
                          | "negociacion"
                          | "confirmado"
                          | "celebrado"
                          | "cancelado",
                      )
                    }
                  >
                    {Object.entries(CONCERT_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Título del evento *</Label>
                  <Input
                    value={concertTitle}
                    onChange={(e) => setConcertTitle(e.target.value)}
                    placeholder="Ej. Recital Cante Jondo o Viaje Cultural a Jerez"
                  />
                </div>
                <div>
                  <Label>Intérprete</Label>
                  <select
                    className="w-full rounded-md border px-3 py-2 text-sm"
                    value={concertArtistId}
                    onChange={(e) => setConcertArtistId(e.target.value)}
                  >
                    {snapshot.artists.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.artisticName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Sala / Lugar</Label>
                  <select
                    className="w-full rounded-md border px-3 py-2 text-sm"
                    value={concertVenueId}
                    onChange={(e) => setConcertVenueId(e.target.value)}
                    disabled={dateAndPlaceTbd}
                  >
                    <option value="">Por definir</option>
                    {snapshot.venues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.city})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-purple-950">
                    <input
                      type="checkbox"
                      checked={dateAndPlaceTbd}
                      onChange={(e) => {
                        setDateAndPlaceTbd(e.target.checked)
                        if (e.target.checked) setProvisionalBookingsOpen(true)
                      }}
                    />
                    Fecha y lugar aún por definir (abrir reservas provisionales con aviso)
                  </label>
                </div>
                <div>
                  <Label>Fecha y hora</Label>
                  <Input
                    type="datetime-local"
                    value={concertDateIso}
                    onChange={(e) => setConcertDateIso(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Guitarra</Label>
                  <Input
                    value={concertGuitarist}
                    onChange={(e) => setConcertGuitarist(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Caché sala (€)</Label>
                  <Input
                    type="number"
                    value={concertCache}
                    onChange={(e) => setConcertCache(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Precio entrada (€)</Label>
                  <Input
                    type="number"
                    value={concertTicket}
                    onChange={(e) => setConcertTicket(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Quórum mínimo</Label>
                  <Input
                    type="number"
                    value={minAttendees}
                    onChange={(e) => setMinAttendees(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Inscritos actuales</Label>
                  <Input
                    type="number"
                    value={currentAttendees}
                    onChange={(e) => setCurrentAttendees(e.target.value)}
                  />
                </div>
              </div>

              <Button
                disabled={!canManage || isPending || !concertTitle.trim()}
                className="w-full bg-amber-800 hover:bg-amber-900"
                onClick={() => {
                  startTransition(async () => {
                    const payload = {
                      id: editingConcertId ?? undefined,
                      title: concertTitle,
                      eventKind,
                      artistId: concertArtistId,
                      venueId: dateAndPlaceTbd ? null : concertVenueId || null,
                      startsAtIso: new Date(concertDateIso).toISOString(),
                      dateAndPlaceTbd,
                      provisionalBookingsOpen: dateAndPlaceTbd ? true : provisionalBookingsOpen,
                      autoNotifyToConfirm,
                      cancelIfBelowMinAttendees,
                      minAttendees: Number(minAttendees) || 0,
                      currentAttendees: Number(currentAttendees) || 0,
                      agreedCacheEur: Number(concertCache) || 2200,
                      ticketPriceEur: Number(concertTicket) || 25,
                      guitaristName: concertGuitarist,
                      status: concertStatus,
                      notes: concertNotes || null,
                      createCalcomMeeting: !editingConcertId,
                      generateStandardMediaPack: !editingConcertId,
                    }
                    if (editingConcertId) {
                      await updateConcertAction(payload)
                      setFeedback(
                        `Evento «${concertTitle}» actualizado y sincronizado en la Agenda.`,
                      )
                    } else {
                      await createConcertAction(payload)
                      setFeedback(
                        `Evento «${concertTitle}» creado y añadido automáticamente a la Agenda y Landing.`,
                      )
                      if (appliedConcertsSearch === null) {
                        setAppliedConcertsSearch("")
                      }
                    }
                    resetConcertForm()
                    router.refresh()
                  })
                }}
              >
                {editingConcertId
                  ? "Guardar Cambios del Evento"
                  : "Crear Evento y Sincronizar con Agenda"}
              </Button>
                <DialogFooter className="pt-2">
                  <Button type="button" variant="outline" onClick={resetConcertForm}>
                    Cancelar
                  </Button>
                </DialogFooter>
              </div>
            </DialogContent>
          </Dialog>

          {/* Modal Registrar Reserva Provisional Manual */}
          <Dialog open={isProvisionalModalOpen} onOpenChange={setIsProvisionalModalOpen}>
            <DialogContent className="w-[calc(100vw-1.5rem)] max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:w-full sm:max-w-xl sm:p-6 lg:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Registrar Reserva Provisional de Asistente</DialogTitle>
                <DialogDescription>
                  Añade manualmente una reserva provisional a un concierto o evento.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2.5">
              <select
                className="w-full rounded-md border px-3 py-2 text-sm"
                value={provConcertId}
                onChange={(e) => setProvConcertId(e.target.value)}
              >
                {snapshot.concerts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <Input
                value={provAttendeeName}
                onChange={(e) => setProvAttendeeName(e.target.value)}
                placeholder="Nombre del interesado *"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={provAttendeePhone}
                  onChange={(e) => setProvAttendeePhone(e.target.value)}
                  placeholder="Teléfono (+34...)"
                />
                <Input
                  type="number"
                  value={provSeats}
                  onChange={(e) => setProvSeats(e.target.value)}
                  placeholder="Plazas"
                />
              </div>
              <Button
                size="sm"
                disabled={!canManage || isPending || !provAttendeeName.trim()}
                className="w-full"
                onClick={() => {
                  startTransition(async () => {
                    await createProvisionalBookingAction({
                      concertId: provConcertId,
                      attendeeName: provAttendeeName,
                      attendeeEmail: null,
                      attendeePhone: provAttendeePhone || null,
                      seats: Number(provSeats) || 1,
                      notes: null,
                    })
                    setProvAttendeeName("")
                    setIsProvisionalModalOpen(false)
                    setFeedback("Reserva provisional registrada.")
                    router.refresh()
                  })
                }}
              >
                Guardar Reserva Provisional
              </Button>
                <DialogFooter className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsProvisionalModalOpen(false)}
                  >
                    Cancelar
                  </Button>
                </DialogFooter>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
          SECCIÓN d) SIMULADOR DE OFERTAS → MÓDULO DE ENVÍOS
      ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */}
      {mainSection === "d_simulador" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {snapshot.concertOffers.map((offer) => (
              <div key={offer.id} className="rounded-xl border bg-white p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-stone-900">{offer.title}</h4>
                    <p className="text-xs text-stone-500">
                      Fecha propuesta: {offer.proposedDateText} · Caché: {offer.proposedCacheEur} €
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-emerald-600 text-white">{offer.status}</Badge>
                    <Link href="/envios">
                      <Button size="sm" variant="outline">
                        Abrir en Envíos
                      </Button>
                    </Link>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg border bg-stone-50 p-3 text-xs text-stone-700">
                  {offer.whatsappPreview}
                </pre>
              </div>
            ))}
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-xs space-y-3 lg:col-span-5">
            <h3 className="text-base font-bold text-stone-900">
              d · Simular Oferta con Pack de Vídeos y Pasar a Envíos
            </h3>
            <div className="space-y-2.5">
              <div>
                <Label>Título de la propuesta</Label>
                <Input value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} />
              </div>
              <div>
                <Label>Intérprete</Label>
                <select
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  value={offerArtistId}
                  onChange={(e) => setOfferArtistId(e.target.value)}
                >
                  {snapshot.artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.artisticName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Sala destinataria (o todas las de su tipo)</Label>
                <select
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  value={offerVenueId}
                  onChange={(e) => setOfferVenueId(e.target.value)}
                >
                  <option value="">Todas las salas del segmento</option>
                  {snapshot.venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.city})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Fecha propuesta</Label>
                  <Input value={offerDateText} onChange={(e) => setOfferDateText(e.target.value)} />
                </div>
                <div>
                  <Label>Caché (€)</Label>
                  <Input
                    type="number"
                    value={offerCache}
                    onChange={(e) => setOfferCache(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <Button
              disabled={!canManage || isPending}
              className="w-full bg-amber-800 hover:bg-amber-900"
              onClick={() => {
                startTransition(async () => {
                  await simulateConcertOfferAction({
                    title: offerTitle,
                    artistId: offerArtistId,
                    venueId: offerVenueId || null,
                    targetVenueKind: "sala_flamenco",
                    proposedDateText: offerDateText,
                    proposedCacheEur: Number(offerCache) || 2400,
                    includesGroup: true,
                    guitaristName: "Diego del Morón",
                    channels: ["whatsapp", "telegram", "email"],
                    createCampaignInEnvios: true,
                  })
                  setFeedback("Oferta simulada y programada en el módulo de Envíos.")
                  router.refresh()
                })
              }}
            >
              Simular Oferta y Programar en Envíos
            </Button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
          SECCIÓN e) CAPTAR SALAS / ARTISTAS DE LA WEB
      ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */}
      {mainSection === "e_captar_web" && (
        <div className="mx-auto max-w-2xl rounded-xl border bg-white p-6 shadow-xs space-y-4">
          <Badge className="bg-amber-700 text-white">e · Captación Automática desde Web</Badge>
          <h3 className="text-lg font-bold text-stone-900">
            Extraer Sala, Tablao, Ateneo o Intérprete desde su URL Oficial
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>¿Qué quieres captar?</Label>
              <select
                className="w-full rounded-md border px-3 py-2 text-sm"
                value={scrapeTargetType}
                onChange={(e) => setScrapeTargetType(e.target.value as "venue" | "artist")}
              >
                <option value="venue">Sala / Tablao / Ateneo / Ayuntamiento</option>
                <option value="artist">Artista Flamenco (para ofrecerle Pack Digital 360º)</option>
              </select>
            </div>
            <div>
              <Label>Ciudad</Label>
              <Input value={scrapeCity} onChange={(e) => setScrapeCity(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>URL del sitio web *</Label>
              <Input value={scrapeUrl} onChange={(e) => setScrapeUrl(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>Nombre opcional</Label>
              <Input
                value={scrapeFallbackName}
                onChange={(e) => setScrapeFallbackName(e.target.value)}
              />
            </div>
          </div>
          <Button
            disabled={!canManage || isPending || !scrapeUrl.trim()}
            className="w-full bg-amber-800 hover:bg-amber-900"
            onClick={() => {
              startTransition(async () => {
                const res = await scrapeWebEntityAction({
                  targetType: scrapeTargetType,
                  websiteUrl: scrapeUrl,
                  fallbackName: scrapeFallbackName || null,
                  fallbackCity: scrapeCity,
                  venueKind: "tablao",
                })
                setFeedback(`Captado desde web: «${res.name}» (${res.email}).`)
                router.refresh()
              })
            }}
          >
            Extraer Datos de la Web e Incorporar al Maestro
          </Button>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
          SECCIÓN f) SERVICIOS DIGITALES A ARTISTAS (Búsqueda + Alta + Modificación + Baja)
      ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */}
      {mainSection === "f_servicios_artistas" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <SearchToolbar
              value={searchDigitalServices}
              onChange={setSearchDigitalServices}
              placeholder="Buscar servicio digital por artista, pack o dominio..."
              countLabel={`${filteredDigitalServices.length} packs activos`}
            />

            {filteredDigitalServices.map((ds) => {
              const artist = snapshot.artists.find((a) => a.id === ds.artistId)
              return (
                <div
                  key={ds.id}
                  className={`rounded-xl border bg-white p-5 shadow-xs space-y-2 ${
                    editingDigitalServiceId === ds.id ? "ring-2 ring-amber-600" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-stone-900">{ds.packName}</h4>
                        <Badge className="bg-emerald-600 text-white">{ds.status}</Badge>
                      </div>
                      <p className="text-xs text-stone-500">
                        Artista: <strong>{artist?.artisticName ?? "Intérprete"}</strong> · Dominio:{" "}
                        {ds.landingDomain || "En configuración"} · Alta: {ds.setupFeeEur} € +{" "}
                        {ds.monthlyFeeEur} €/mes
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 text-xs"
                        onClick={() => loadDigitalServiceForEdit(ds)}
                      >
                        <Edit3 className="size-3.5" /> Modificar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canManage || isPending}
                        className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
                        onClick={() => {
                          const packArtist = snapshot.artists.find((a) => a.id === ds.artistId)
                          setDeletionConfirm({
                            title: "¿Confirmar baja del pack de servicios digitales?",
                            entityName: `${ds.packName} (${packArtist?.artisticName || "Artista"})`,
                            description: "Se dará de baja el pack digital para este intérprete:",
                            warnings: [
                              `Pack: ${ds.packName} · Cuota mensual: ${ds.monthlyFeeEur} €/mes`,
                              `Intérprete: ${packArtist?.artisticName || "No asignado"}`,
                              "Se cancelará el registro de este pack de servicios digitales.",
                            ],
                            onConfirm: async () => {
                              await deleteArtistDigitalServiceAction(ds.id)
                              if (editingDigitalServiceId === ds.id) resetDigitalServiceForm()
                              setFeedback(`Pack «${ds.packName}» eliminado.`)
                              router.refresh()
                            },
                          })
                        }}
                      >
                        <Trash2 className="size-3.5" /> Baja
                      </Button>
                    </div>
                  </div>
                  {ds.stripePaymentLinkUrl && (
                    <a
                      href={ds.stripePaymentLinkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline"
                    >
                      Pasarela de pago Stripe/Bizum
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              )
            })}
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-xs space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">
                {editingDigitalServiceId
                  ? "Modificar Pack Digital de Artista"
                  : "Alta de Pack Digital 360º para Artista"}
              </h3>
              {editingDigitalServiceId && (
                <Button size="sm" variant="ghost" onClick={resetDigitalServiceForm}>
                  <X className="mr-1 size-3.5" /> Cancelar
                </Button>
              )}
            </div>

            <div className="space-y-2.5">
              <div>
                <Label>Artista destinatario</Label>
                <select
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  value={packArtistId}
                  onChange={(e) => setPackArtistId(e.target.value)}
                >
                  {snapshot.artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.artisticName}
                    </option>
                  ))}
                </select>
              </div>
              {!editingDigitalServiceId && (
                <div>
                  <Label>Plantilla de Pack</Label>
                  <select
                    className="w-full rounded-md border px-3 py-2 text-sm"
                    value={packPresetIdx}
                    onChange={(e) => {
                      const idx = Number(e.target.value)
                      setPackPresetIdx(idx)
                      const p = snapshot.digitalPackPresets[idx]
                      if (p) {
                        setPackSetupEur(String(p.setupFeeEur))
                        setPackMonthlyEur(String(p.monthlyFeeEur))
                      }
                    }}
                  >
                    {snapshot.digitalPackPresets.map((p, idx) => (
                      <option key={p.packName} value={idx}>
                        {p.packName} ({p.setupFeeEur} € + {p.monthlyFeeEur} €/mes)
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <Label>Nombre personalizado del Pack</Label>
                <Input
                  value={packCustomName}
                  onChange={(e) => setPackCustomName(e.target.value)}
                  placeholder={snapshot.digitalPackPresets[packPresetIdx]?.packName}
                />
              </div>
              <div>
                <Label>Estado</Label>
                <select
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  value={packStatus}
                  onChange={(e) =>
                    setPackStatus(
                      e.target.value as
                        | "propuesta"
                        | "activo"
                        | "en_produccion"
                        | "entregado"
                        | "pausado",
                    )
                  }
                >
                  <option value="propuesta">Propuesta</option>
                  <option value="en_produccion">En producción</option>
                  <option value="activo">Activo</option>
                  <option value="entregado">Entregado</option>
                  <option value="pausado">Pausado</option>
                </select>
              </div>
              <div>
                <Label>Dominio de la Landing del Artista</Label>
                <Input value={packDomain} onChange={(e) => setPackDomain(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Alta inicial (€)</Label>
                  <Input
                    type="number"
                    value={packSetupEur}
                    onChange={(e) => setPackSetupEur(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Cuota mensual (€)</Label>
                  <Input
                    type="number"
                    value={packMonthlyEur}
                    onChange={(e) => setPackMonthlyEur(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Button
              disabled={!canManage || isPending}
              className="w-full bg-amber-800 hover:bg-amber-900"
              onClick={() => {
                startTransition(async () => {
                  const preset =
                    snapshot.digitalPackPresets[packPresetIdx] ?? snapshot.digitalPackPresets[0]
                  const payload = {
                    id: editingDigitalServiceId ?? undefined,
                    artistId: packArtistId,
                    packName: packCustomName.trim() || preset.packName,
                    status: packStatus,
                    includesLanding: true,
                    landingDomain: packDomain,
                    includesAiAgent: true,
                    includesWhatsappChannel: true,
                    includesTelegramBot: true,
                    includesInstagramSetup: true,
                    includesYoutubeChannel: true,
                    includesNineVideosPack: true,
                    setupFeeEur: Number(packSetupEur) || preset.setupFeeEur,
                    monthlyFeeEur: Number(packMonthlyEur) || preset.monthlyFeeEur,
                    notes: packNotes || preset.description,
                  }
                  if (editingDigitalServiceId) {
                    await updateArtistDigitalServiceAction(payload)
                    setFeedback("Pack digital actualizado.")
                  } else {
                    await createArtistDigitalServiceAction(payload)
                    setFeedback("Pack digital creado con enlace de pago Stripe/Bizum.")
                  }
                  resetDigitalServiceForm()
                  router.refresh()
                })
              }}
            >
              {editingDigitalServiceId
                ? "Guardar Cambios del Pack Digital"
                : "Activar Pack Digital + Link de Pago"}
            </Button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
          SECCIÓN g) ASISTENTE DE BUSCAR CLIENTES (Salas Maps + Artistas Web + Instituciones/Festivales)
      ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */}
      {mainSection === "g_buscar_clientes" && <ProspectingAssistant />}

      {/* ─── Modal de reconfirmación de bajas y protección de integridad maestro-detalle ─── */}
      <AlertDialog
        open={Boolean(deletionConfirm)}
        onOpenChange={(open) => {
          if (!open && !isPending) setDeletionConfirm(null)
        }}
      >
        <AlertDialogContent className="max-w-lg border-rose-200">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="size-5" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Reconfirmación de Baja · Integridad Relacional
              </span>
            </div>
            <AlertDialogTitle className="text-lg font-bold text-stone-900 mt-1">
              {deletionConfirm?.title}
            </AlertDialogTitle>
            <div className="rounded-md bg-stone-100 px-3 py-2 text-sm font-semibold text-stone-900">
              «{deletionConfirm?.entityName}»
            </div>
            <AlertDialogDescription className="text-xs text-stone-600 space-y-2.5 mt-2">
              <p>{deletionConfirm?.description}</p>
              {deletionConfirm && deletionConfirm.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-stone-800 space-y-1.5 text-left">
                  <p className="font-semibold text-amber-950 flex items-center gap-1.5 text-xs">
                    <AlertTriangle className="size-4 text-amber-600 shrink-0" />
                    Impacto en registros vinculados (Master-Detail):
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-xs text-stone-700 pl-1">
                    {deletionConfirm.warnings.map((w, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-[11px] text-rose-700 font-medium">
                ⚠️ Esta acción no se puede deshacer. Se garantizará que no queden registros ni archivos huérfanos.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel
              disabled={isPending}
              onClick={() => setDeletionConfirm(null)}
              className="text-stone-700"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              className="bg-rose-700 hover:bg-rose-800 text-white gap-1.5 shadow-sm"
              onClick={() => {
                if (!deletionConfirm) return
                const action = deletionConfirm.onConfirm
                startTransition(async () => {
                  try {
                    await action()
                  } finally {
                    setDeletionConfirm(null)
                  }
                })
              }}
            >
              <Trash2 className="size-4" />
              {isPending ? "Eliminando registros..." : "Sí, dar de baja definitivamente"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── Modal para Visualizar / Modificar Ficha del Intérprete ─── */}
      <Dialog
        open={Boolean(viewingArtist)}
        onOpenChange={(open) => {
          if (!open) setViewingArtist(null)
        }}
      >
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto border-amber-300 bg-white p-6 shadow-xl">
          {viewingArtist && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 text-amber-900">
                  <Guitar className="size-5 text-amber-800" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Ficha del Intérprete
                  </span>
                </div>
                <DialogTitle className="text-xl font-bold text-stone-900 flex flex-wrap items-center gap-2 mt-1">
                  <span>{viewingArtist.artisticName}</span>
                  <Badge className="bg-amber-100 text-amber-900 border-amber-300">
                    {ARTIST_DISCIPLINE_LABELS[viewingArtist.discipline as ArtistDiscipline] ?? viewingArtist.discipline}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    Caché: {viewingArtist.baseCacheEur} € (mín. {viewingArtist.minCacheEur} €)
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-stone-500">
                  Consulta de datos maestros, enlaces web, material multimedia y opciones de modificación directa.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 my-2 text-xs">
                {/* Cabecera con imagen y datos identificativos */}
                <div className="flex flex-col sm:flex-row gap-4 p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                  {viewingArtist.imagenprincipal ? (
                    <div className="w-24 h-24 rounded-lg overflow-hidden bg-stone-200 shrink-0 border border-stone-300">
                      <img
                        src={viewingArtist.imagenprincipal}
                        alt={viewingArtist.artisticName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          ;(e.currentTarget as HTMLImageElement).style.display = "none"
                        }}
                      />
                    </div>
                  ) : (
                    <div className="w-24 h-24 rounded-lg bg-amber-100 border border-amber-200 flex flex-col items-center justify-center text-amber-800 shrink-0">
                      <Music className="size-8 opacity-60" />
                      <span className="text-[10px] font-semibold mt-1">Sin imagen</span>
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-stone-400 block text-[10px] uppercase font-bold">Nombre Legal</span>
                        <span className="text-stone-900 font-semibold">{viewingArtist.legalName || "—"}</span>
                      </div>
                      <div>
                        <span className="text-stone-400 block text-[10px] uppercase font-bold">Ciudad Base</span>
                        <span className="text-stone-900 font-semibold">{viewingArtist.city || "—"}</span>
                      </div>
                      <div>
                        <span className="text-stone-400 block text-[10px] uppercase font-bold">Teléfono</span>
                        <span className="text-stone-900">{viewingArtist.phone || "Sin teléfono"}</span>
                      </div>
                      <div>
                        <span className="text-stone-400 block text-[10px] uppercase font-bold">Email</span>
                        <span className="text-stone-900">{viewingArtist.email || "Sin email"}</span>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-stone-200/60">
                      <span className="text-stone-400 block text-[10px] uppercase font-bold">Representación Actual</span>
                      {(() => {
                        const rep = snapshot.representatives.find((r) => r.id === viewingArtist.representativeId)
                        if (rep) {
                          return (
                            <span className="text-emerald-900 font-medium flex items-center gap-1.5 mt-0.5">
                              <UserCheck className="size-3.5 text-emerald-700" />
                              Representado por <strong>{rep.fullName}</strong> ({rep.agencyName || "Agencia"}) · Acuerdo mutuo activo
                            </span>
                          )
                        }
                        return (
                          <span className="text-stone-600 italic flex items-center gap-1 mt-0.5">
                            Auto-representado (gestionado directamente por el artista)
                          </span>
                        )
                      })()}
                    </div>
                  </div>
                </div>

                {/* Formación y Guitarrista Titular */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border border-stone-200 bg-white">
                    <span className="text-stone-400 block text-[10px] uppercase font-bold mb-1">Guitarrista Titular</span>
                    <p className="font-semibold text-stone-900">{viewingArtist.leadGuitarist || "No especificado"}</p>
                    {viewingArtist.alternateGuitarists && (
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Suplentes: {Array.isArray(viewingArtist.alternateGuitarists) ? viewingArtist.alternateGuitarists.join(", ") : viewingArtist.alternateGuitarists}
                      </p>
                    )}
                  </div>
                  <div className="p-3 rounded-lg border border-stone-200 bg-white">
                    <span className="text-stone-400 block text-[10px] uppercase font-bold mb-1">Formación Escénica</span>
                    <p className="text-stone-800">{viewingArtist.groupFormation || "Formación no especificada"}</p>
                  </div>
                </div>

                {/* Enlaces web y Redes Sociales */}
                <div className="p-3 rounded-lg border border-stone-200 bg-white space-y-1.5">
                  <span className="text-stone-400 block text-[10px] uppercase font-bold">Presencia Web & Redes</span>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {viewingArtist.websiteUrl ? (
                      <a
                        href={viewingArtist.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-stone-100 px-2 py-1 text-xs text-stone-700 hover:bg-stone-200 hover:text-amber-900"
                      >
                        <Globe className="size-3.5" /> Web Oficial
                      </a>
                    ) : (
                      <span className="text-[11px] text-stone-400">Sin web · </span>
                    )}
                    {(viewingArtist.instagramUrl || viewingArtist.instagramHandle) && (
                      <a
                        href={viewingArtist.instagramUrl || `https://instagram.com/${viewingArtist.instagramHandle?.replace("@", "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-pink-50 px-2 py-1 text-xs font-medium text-pink-700 hover:bg-pink-100"
                      >
                        <ExternalLink className="size-3.5" /> Instagram
                      </a>
                    )}
                    {viewingArtist.facebookUrl && (
                      <a
                        href={viewingArtist.facebookUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                      >
                        <ExternalLink className="size-3.5" /> Facebook
                      </a>
                    )}
                    {viewingArtist.telegramUrl && (
                      <a
                        href={viewingArtist.telegramUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-sky-50 px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100"
                      >
                        <Send className="size-3.5" /> Telegram
                      </a>
                    )}
                    {viewingArtist.tiktokUrl && (
                      <a
                        href={viewingArtist.tiktokUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-1 text-xs font-medium text-stone-800 hover:bg-neutral-200"
                      >
                        <ExternalLink className="size-3.5" /> TikTok
                      </a>
                    )}
                  </div>
                </div>

                {/* Biografía Artística (HTML multilínea) */}
                <div className="p-3.5 rounded-lg border border-amber-200/80 bg-amber-50/40 space-y-1.5">
                  <span className="text-amber-950 font-bold block text-[11px] uppercase tracking-wider">
                    Biografía / Presentación Artística
                  </span>
                  <div
                    className="text-stone-700 text-xs leading-relaxed max-h-40 overflow-y-auto pr-1"
                    dangerouslySetInnerHTML={{
                      __html: viewingArtist.biography || "<i>Sin biografía artística registrada.</i>",
                    }}
                  />
                </div>
              </div>

              <DialogFooter className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 border-t pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingArtist(null)}
                  className="w-full sm:w-auto text-xs"
                >
                  Cerrar
                </Button>
                <Button
                  type="button"
                  className="w-full sm:w-auto bg-amber-800 hover:bg-amber-900 text-white gap-1.5 text-xs shadow-sm"
                  onClick={() => handleModifyArtistDirectly(viewingArtist)}
                >
                  <Edit3 className="size-3.5" />
                  Modificar datos del intérprete en formulario completo
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
