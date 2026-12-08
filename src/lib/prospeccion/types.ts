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
});

export const searchEntitiesSchema = z.object({
  categoria: z.string().trim().max(120).optional().default("Todas"),
  ambito: z.string().trim().max(120).optional().default(""),
  tematica: z.string().trim().max(200).optional().default(""),
  consulta: z.string().trim().max(300).optional().default(""),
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

export type ProspectDetail = ProspectCard & {
  horario?: string[];
  reseñas?: ProspectReview[];
  analisisWeb: WebAnalysisResult;
  puntuacion: ProspectScore;
  diagnostico?: ProspectDiagnostic | null;
};

export const saveProspectToCrmSchema = z.object({
  mode: z.enum(PROSPECT_MODES),
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(240),
  tipo: z.string().trim().max(160).optional().default(""),
  direccion: z.string().trim().max(400).optional().default(""),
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
