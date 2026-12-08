import "server-only";
import type { ProspectCard, ProspectReview } from "@/lib/prospeccion/types";
import { AppError } from "@/server/errors";

const PLACES_BASE_URL = "https://places.googleapis.com/v1";

const COUNTRIES: Record<string, string> = {
  espana: "ES",
  spain: "ES",
  mexico: "MX",
  argentina: "AR",
  colombia: "CO",
  chile: "CL",
  peru: "PE",
  uruguay: "UY",
  paraguay: "PY",
  ecuador: "EC",
  bolivia: "BO",
  venezuela: "VE",
  guatemala: "GT",
  "costa rica": "CR",
  panama: "PA",
  "republica dominicana": "DO",
  "puerto rico": "PR",
  "el salvador": "SV",
  honduras: "HN",
  nicaragua: "NI",
  portugal: "PT",
  andorra: "AD",
  "estados unidos": "US",
  francia: "FR",
  italia: "IT",
  "reino unido": "GB",
};

const SEARCH_FIELDS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.rating",
  "places.userRatingCount",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.businessStatus",
  "places.primaryTypeDisplayName",
  "nextPageToken",
].join(",");

const DETAIL_FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "rating",
  "userRatingCount",
  "nationalPhoneNumber",
  "internationalPhoneNumber",
  "websiteUri",
  "googleMapsUri",
  "businessStatus",
  "primaryTypeDisplayName",
  "regularOpeningHours",
  "reviews",
].join(",");

export type PlacesDeps = {
  apiKey?: string;
  fetchImpl?: typeof fetch;
};

type RawPlace = {
  id?: string;
  displayName?: { text?: string };
  primaryTypeDisplayName?: { text?: string };
  formattedAddress?: string;
  rating?: number;
  userRatingCount?: number;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  businessStatus?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  reviews?: {
    authorAttribution?: { displayName?: string };
    rating?: number;
    relativePublishTimeDescription?: string;
    text?: { text?: string };
  }[];
};

function resolveGoogleKey(deps: PlacesDeps): string {
  const key = (deps.apiKey ?? process.env.GOOGLE_API_KEY ?? "").trim();
  if (!key) {
    throw new AppError(
      400,
      "google_places_not_configured",
      "Falta configurar GOOGLE_API_KEY en el servidor (Places API New) para buscar salas en Google Maps.",
    );
  }
  return key;
}

async function parseGoogleError(res: Response): Promise<AppError> {
  let msg = "";
  try {
    const j = (await res.json()) as { error?: { message?: string } };
    msg = j?.error?.message ?? "";
  } catch {
    // ignore parse error
  }
  if (res.status === 403 || /not been used|disabled|PERMISSION_DENIED/i.test(msg)) {
    return new AppError(
      403,
      "google_places_forbidden",
      "Google no permite usar la clave para Places. Comprueba en Google Cloud que «Places API (New)» y la facturación están activadas.",
    );
  }
  if (res.status === 400 && /API key not valid/i.test(msg)) {
    return new AppError(400, "google_places_invalid_key", "La clave GOOGLE_API_KEY no es válida.");
  }
  if (res.status === 429) {
    return new AppError(429, "google_places_rate_limit", "Se ha alcanzado el límite de búsquedas de Google Places. Espera un momento.");
  }
  return new AppError(502, "google_places_error", `Google Places ha devuelto un error (${res.status}).`);
}

function mapPlaceToCard(p: RawPlace): ProspectCard {
  return {
    id: p.id || `place_${Math.random().toString(36).slice(2, 10)}`,
    mode: "salas",
    nombre: p.displayName?.text || "Sin nombre",
    tipo: p.primaryTypeDisplayName?.text || "",
    direccion: p.formattedAddress || "",
    valoracion: p.rating ?? null,
    resenas: p.userRatingCount ?? 0,
    telefono: p.nationalPhoneNumber || p.internationalPhoneNumber || "",
    telefonoInternacional: p.internationalPhoneNumber || "",
    web: p.websiteUri || "",
    maps: p.googleMapsUri || "",
    estadoNegocio: p.businessStatus || "OPERATIONAL",
  };
}

export async function searchGooglePlaces(
  params: { tipo: string; ciudad: string; pais?: string; token?: string },
  deps: PlacesDeps = {},
): Promise<{ negocios: ProspectCard[]; siguiente: string | null }> {
  const key = resolveGoogleKey(deps);
  const fetchFn = deps.fetchImpl ?? fetch;
  const paisTxt = (params.pais || "España").trim();
  const normalizedCountry = paisTxt
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const body: Record<string, unknown> = {
    textQuery: `${params.tipo.trim()} en ${params.ciudad.trim()}, ${paisTxt}`,
    languageCode: "es",
    pageSize: 20,
  };
  const region = COUNTRIES[normalizedCountry];
  if (region) body.regionCode = region;
  if (params.token) body.pageToken = params.token;

  const res = await fetchFn(`${PLACES_BASE_URL}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": SEARCH_FIELDS,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) throw await parseGoogleError(res);
  const json = (await res.json()) as { places?: RawPlace[]; nextPageToken?: string };
  const negocios = (json.places ?? [])
    .map(mapPlaceToCard)
    .filter((n) => n.estadoNegocio !== "CLOSED_PERMANENTLY");

  return { negocios, siguiente: json.nextPageToken ?? null };
}

export async function getGooglePlaceDetail(
  placeId: string,
  deps: PlacesDeps = {},
): Promise<ProspectCard & { horario: string[]; reseñas: ProspectReview[] }> {
  const key = resolveGoogleKey(deps);
  const fetchFn = deps.fetchImpl ?? fetch;

  const res = await fetchFn(`${PLACES_BASE_URL}/places/${encodeURIComponent(placeId)}?languageCode=es`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": DETAIL_FIELDS,
    },
  });

  if (!res.ok) throw await parseGoogleError(res);
  const p = (await res.json()) as RawPlace;

  return {
    ...mapPlaceToCard(p),
    horario: p.regularOpeningHours?.weekdayDescriptions ?? [],
    reseñas: (p.reviews ?? []).map((r) => ({
      autor: r.authorAttribution?.displayName || "Usuario",
      nota: r.rating ?? null,
      cuando: r.relativePublishTimeDescription || "",
      texto: r.text?.text || "",
    })),
  };
}
