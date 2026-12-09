import { z } from "zod";

export const PROSPECT_MODES = ["salas", "artistas", "entidades"] as const;
export type ProspectMode = (typeof PROSPECT_MODES)[number];

export const ARTIST_DISCIPLINES_FILTER = [
  "Todos",
  "Cantaor",
  "Bailaor",
  "Guitarrista",
  "Percusionista",
  "Compañía flamenca",
] as const;

export const ARTIST_IMPORTANCE_FILTER = [
  "Todas",
  "Consagrados",
  "Consolidados",
  "Emergentes",
] as const;

export const ENTITY_CATEGORIES_FILTER = [
  "Todas",
  "Administración Pública (Ayuntamientos / Diputaciones / CC AA · Cultura y Subvenciones)",
  "Ateneo Cultural",
  "Peña Flamenca",
  "Teatro / Auditorio",
  "Festival Flamenco",
  "Centro Cultural / Club Social",
] as const;

export const searchPlacesSchema = z.object({
  tipo: z.string().trim().min(1, "Indica el tipo de sala o espacio").max(120),
  ciudad: z.string().trim().min(1, "Indica la ciudad").max(120),
  pais: z.string().trim().max(80).optional().default("España"),
  token: z.string().trim().max(500).optional(),
});

export const searchArtistsSchema = z.object({
  disciplina: z.string().trim().max(80).optional().default("Todos"),
  residencia: z.string().trim().max(120).optional().default(""),
  importancia: z.string().trim().max(80).optional().default("Todas"),
  palos: z.string().trim().max(200).optional().default(""),
  consulta: z.string().trim().max(300).optional().default(""),
  activityTypeId: z.string().trim().max(100).optional(),
});

export const searchEntitiesSchema = z.object({
  categoria: z.string().trim().max(120).optional().default("Todas"),
  ambito: z.string().trim().max(120).optional().default(""),
  tematica: z.string().trim().max(200).optional().default(""),
  consulta: z.string().trim().max(300).optional().default(""),
  activityTypeId: z.string().trim().max(100).optional(),
});

export const prospectCardSchema = z.object({
  id: z.string().trim().min(1).max(200),
  mode: z.enum(PROSPECT_MODES),
  nombre: z.string().trim().min(1).max(240),
  tipo: z.string().trim().max(160).default(""),
  direccion: z.string().trim().max(400).default(""),
  residencia: z.string().trim().max(200).optional(),
  ubicacion: z.string().trim().max(200).optional(),
  importancia: z.string().trim().max(100).optional(),
  palos: z.array(z.string().trim().max(80)).optional(),
  representante: z.string().trim().max(200).optional(),
  agencia: z.string().trim().max(200).optional(),
  organismo: z.string().trim().max(240).optional(),
  subvencionesActividad: z.string().trim().max(500).optional(),
  responsable: z.string().trim().max(200).optional(),
  web: z.string().trim().max(500).default(""),
  correo: z.string().trim().max(200).optional(),
  telefono: z.string().trim().max(80).default(""),
  telefonoInternacional: z.string().trim().max(80).default(""),
  maps: z.string().trim().max(500).default(""),
  valoracion: z.number().nullable().default(null),
  resenas: z.number().int().min(0).default(0),
  estadoNegocio: z.string().trim().max(80).default("OPERATIONAL"),
  resumen: z.string().trim().max(1000).optional(),
  activityTypeId: z.string().trim().max(100).optional(),
  activityTypeName: z.string().trim().max(160).optional(),
});

export type ProspectCard = z.infer<typeof prospectCardSchema>;

export type ProspectReview = {
  autor: string;
  nota: number | null;
  cuando: string;
  texto: string;
  quejaAtencion?: boolean;
};

export type WebAnalysisResult = {
  tieneWeb: boolean;
  accesible: boolean;
  esRedSocial: string | null;
  https: boolean;
  movil: boolean | null;
  chat: string | null;
  whatsapp: { numero: string | null } | null;
  reservas: string | null;
  reservaPosible: boolean;
  correos: string[];
  telefonos: string[];
  redes: { instagram?: string; facebook?: string };
  titulo: string;
  descripcion: string;
  texto: string;
  textoContratacion: string;
  paginasLeidas: string[];
  error?: string;
};

export type ProspectScore = {
  total: number;
  nivel: "alta" | "media" | "baja";
  motivos: { puntos: number; texto: string }[];
};

export type ProspectDiagnostic = {
  oportunidad: "alta" | "media" | "baja";
  motivoOportunidad: string;
  resumen: string;
  resenas: {
    bueno: string[];
    malo: string[];
    quejasAtencion: string | null;
  };
  puntos: { titulo: string; detalle: string }[];
  whatsapp: string;
  correo: { asunto: string; cuerpo: string };
  modelo: string;
  fecha: string;
};

export const PROSPECT_STATES = [
  "pendiente",
  "contactado",
  "demo",
  "propuesta",
  "ganado",
  "descartado",
] as const;
export type ProspectState = (typeof PROSPECT_STATES)[number];

export const PROSPECT_STATE_LABELS: Record<ProspectState, string> = {
  pendiente: "Pendiente",
  contactado: "Contactado",
  demo: "Demo",
  propuesta: "Propuesta",
  ganado: "Ganado",
  descartado: "Descartado",
};

export type ProspectMisterioso = {
  enviado?: string;
  contestado?: string;
  nota?: string;
};

export type ProspectCalculo = {
  mensajes: number;
  perdidos: number;
  reservan: number;
  valor: number;
};

export type ProspectPreparacion = Record<string, boolean>;

export type ProspectPrecios = {
  implantacion: number;
  cuota: number;
};

export type ProspectPrecioIA = {
  implantacion: number;
  cuota: number;
  moneda: string;
  impacto: number;
  ventas: number;
  porcentajeRecuperado: number;
  horas: number;
  costeHora: number;
  ahorroHoras: number;
  porcentajeImpacto: number;
  tamano: string;
  explicacion: string;
  preguntas: string[];
  calculo: ProspectCalculo;
  modelo: string;
  fecha: string;
};

export type ProspectMeeting = {
  llamada: string;
  visita: string;
  preguntas: string[];
  objeciones: { objecion: string; respuesta: string }[];
  modelo: string;
  fecha: string;
};

export type ProspectHistoryItem = {
  fecha: string;
  tipo: string;
  texto: string;
};

export type ProspectPreferences = {
  moneda: "€" | "$";
  implantacion: number;
  cuota: number;
  incluye: string;
  contacto: string;
  impuestos: string;
};

export type ProspectDetail = ProspectCard & {
  horario?: string[];
  reseñas?: ProspectReview[];
  analisisWeb: WebAnalysisResult;
  puntuacion: ProspectScore;
  diagnostico?: ProspectDiagnostic | null;
  reunion?: ProspectMeeting | null;
  misterioso?: ProspectMisterioso;
  calculo?: ProspectCalculo;
  preparacion?: ProspectPreparacion;
  precios?: ProspectPrecios;
  precioIA?: ProspectPrecioIA | null;
  estado?: ProspectState;
  proximoPaso?: string;
  notas?: string;
  historial?: ProspectHistoryItem[];
  leadId?: string;
  savedCrmType?: string | null;
  savedCrmId?: string | null;
};

export type ProspectLeadRecord = {
  id: string;
  externalId: string;
  mode: ProspectMode;
  nombre: string;
  tipo: string;
  direccion: string;
  telefono: string;
  correo: string;
  web: string;
  estado: ProspectState;
  proximoPaso: string;
  notas: string;
  savedCrmType: string | null;
  savedCrmId: string | null;
  ficha: ProspectDetail;
  createdAt: string;
  updatedAt: string;
};

export const prospectCalculoSchema = z.object({
  mensajes: z.number().min(0).max(10_000),
  perdidos: z.number().min(0).max(100),
  reservan: z.number().min(0).max(100),
  valor: z.number().min(0).max(1_000_000),
});

export const saveProspectPreferencesSchema = z.object({
  moneda: z.enum(["€", "$"]).default("€"),
  implantacion: z.number().min(0).max(1_000_000).default(900),
  cuota: z.number().min(0).max(1_000_000).default(150),
  incluye: z.string().trim().max(4000).default(""),
  contacto: z.string().trim().max(300).default(""),
  impuestos: z.string().trim().max(300).default("IVA no incluido."),
});

export const updateProspectLeadSchema = z.object({
  externalId: z.string().trim().min(1).max(200),
  estado: z.enum(PROSPECT_STATES).optional(),
  proximoPaso: z.string().trim().max(500).optional(),
  notas: z.string().trim().max(10_000).optional(),
  misterioso: z
    .object({
      enviado: z.string().trim().max(80).optional(),
      contestado: z.string().trim().max(80).optional(),
      nota: z.string().trim().max(500).optional(),
    })
    .optional(),
  calculo: prospectCalculoSchema.optional(),
  preparacion: z.record(z.string(), z.boolean()).optional(),
  precios: z
    .object({
      implantacion: z.number().min(0).max(1_000_000),
      cuota: z.number().min(0).max(1_000_000),
    })
    .optional(),
  precioIA: z.record(z.string(), z.unknown()).nullable().optional(),
  diagnostico: z.record(z.string(), z.unknown()).nullable().optional(),
  reunion: z.record(z.string(), z.unknown()).nullable().optional(),
  addHistory: z
    .object({
      tipo: z.string().trim().min(1).max(60),
      texto: z.string().trim().min(1).max(1000),
    })
    .optional(),
  fichaBase: z.record(z.string(), z.unknown()).optional(),
});

export type ProspectActivityTypeRecord = {
  id: string;
  nombre: string;
  descripcion: string;
  esFlamenco: boolean;
  tiposNegocio: string[];
  paisPorDefecto: string;
  ciudadesSugeridas: string[];
  enfoqueIa: string;
  promptIa: string;
  mensajeBase: string;
  contactoFirma: string;
  activo: boolean;
  orden: number;
  createdAt: string;
  updatedAt: string;
};

export const activityTypeInputSchema = z.object({
  id: z.string().trim().max(100).optional(),
  nombre: z.string().trim().min(1, "El nombre del tipo/actividad es obligatorio").max(120),
  descripcion: z.string().trim().max(400).optional().default(""),
  tiposNegocio: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  paisPorDefecto: z.string().trim().min(1).max(80).default("España"),
  ciudadesSugeridas: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  enfoqueIa: z.string().trim().max(600).optional().default(""),
  promptIa: z.string().trim().max(3000).optional().default(""),
  mensajeBase: z.string().trim().max(2000).optional().default(""),
  contactoFirma: z.string().trim().max(300).optional().default(""),
  activo: z.boolean().optional().default(true),
  orden: z.number().int().min(0).max(999).optional().default(10),
});

export function renderActivityMessageTemplate(
  template: string,
  detail: { nombre: string; direccion?: string; residencia?: string; ubicacion?: string },
): string {
  if (!template.trim()) return "";
  const rawLoc = detail.residencia || detail.ubicacion || detail.direccion || "";
  const parts = rawLoc
    .split(",")
    .map((p) => p.trim().replace(/^\d{4,5}\s*/, "").trim())
    .filter(Boolean);
  const ciudad = (parts.length >= 2 ? parts[parts.length - 2] : parts[0]) || "";
  return template
    .replace(/\{nombre\}/gi, detail.nombre)
    .replace(/\{ciudad\}/gi, ciudad || "vuestra ciudad");
}

export const saveProspectToCrmSchema = z.object({
  mode: z.enum(PROSPECT_MODES),
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(240),
  tipo: z.string().trim().max(160).optional().default(""),
  direccion: z.string().trim().max(400).optional().default(""),
  pais: z.string().trim().max(100).optional().default(""),
  residencia: z.string().trim().max(200).optional().default(""),
  ubicacion: z.string().trim().max(200).optional().default(""),
  palos: z.array(z.string().trim().max(80)).optional().default([]),
  representante: z.string().trim().max(200).optional().default(""),
  agencia: z.string().trim().max(200).optional().default(""),
  organismo: z.string().trim().max(240).optional().default(""),
  subvencionesActividad: z.string().trim().max(500).optional().default(""),
  responsable: z.string().trim().max(200).optional().default(""),
  web: z.string().trim().max(500).optional().default(""),
  correo: z.string().trim().max(200).optional().default(""),
  telefono: z.string().trim().max(80).optional().default(""),
  redesInstagram: z.string().trim().max(500).optional().default(""),
  redesFacebook: z.string().trim().max(500).optional().default(""),
  resumen: z.string().trim().max(1000).optional().default(""),
});

export type SaveProspectToCrmInput = z.infer<typeof saveProspectToCrmSchema>;
