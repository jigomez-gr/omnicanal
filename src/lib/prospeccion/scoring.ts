import type {
  ProspectDiagnostic,
  ProspectReview,
  ProspectScore,
  WebAnalysisResult,
} from "./types";

const COMPLAINT_PATTERNS: readonly RegExp[] = [
  /no (me |nos )?(cogen|coge|cogieron|contestan|contesta|contestaron|responden|responde|respondieron|atienden|atiende|atendieron)\b/i,
  /imposible (contactar|hablar|localizar|comunicar|pedir|coger|conseguir|que (te|me) (cojan|contesten|respondan))/i,
  /nadie (contesta|responde|coge|atiende|me (contest|respond))/i,
  /no hay (manera|forma) de (contactar|hablar|pedir|conseguir|que)/i,
  /llam([eé]|o|amos|ado)( [a-z]+)? (varias|muchas|mil|tres|cuatro|cinco) veces/i,
  /no (me |nos )?(devolvieron|devuelven|han devuelto) la llamada/i,
  /sin (respuesta|contestar|responder)/i,
  /tarda(n|ron)? (mucho|d[ií]as|semanas) en (contestar|responder|dar cita)/i,
  /(dif[ií]cil|complicad[oa]|cuesta( mucho)?) (pedir|conseguir|coger|obtener) (una )?cita/i,
  /tel[eé]fono (siempre )?(comunica|apagado|ocupado)|siempre comunica/i,
  /(whatsapp|mensajes?|correos?|emails?) (sin|no) (contestar|responder|respuesta)/i,
  /ni (contestan|responden|cogen)/i,
];

export function markReviewComplaints(reviews: ProspectReview[]): ProspectReview[] {
  return reviews.map((r) => ({
    ...r,
    quejaAtencion: COMPLAINT_PATTERNS.some((re) => re.test(r.texto || "")),
  }));
}

export function scoreProspect(input: {
  resenas?: number;
  reviews?: ProspectReview[];
  analisisWeb?: WebAnalysisResult;
  diagnostico?: ProspectDiagnostic | null;
}): ProspectScore {
  const motivos: { puntos: number; texto: string }[] = [];
  let total = 10;
  const sumar = (puntos: number, texto: string) => {
    total += puntos;
    motivos.push({ puntos, texto });
  };

  const quejas = (input.reviews ?? []).filter((r) => r.quejaAtencion).length;
  if (quejas > 0 || input.diagnostico?.resenas?.quejasAtencion) {
    const n = Math.min(35, 25 + Math.max(0, quejas - 1) * 5);
    sumar(
      n,
      quejas > 1
        ? `${quejas} reseñas mencionan falta de respuesta o dificultad para contactar`
        : "Sus reseñas mencionan falta de respuesta o dificultad para contactar",
    );
  }

  const resenasCount = input.resenas ?? 0;
  if (resenasCount >= 200) sumar(15, `Mucho movimiento: ${resenasCount} reseñas en Google`);
  else if (resenasCount >= 80) sumar(10, `Buen movimiento: ${resenasCount} reseñas en Google`);
  else if (resenasCount >= 30) sumar(5, `Movimiento medio: ${resenasCount} reseñas en Google`);

  const w = input.analisisWeb;
  if (w) {
    if (!w.tieneWeb) sumar(8, "No tiene web: todo le llega por teléfono");
    else if (w.esRedSocial && !w.accesible) sumar(8, `No tiene web propia, solo ${w.esRedSocial}`);
    else if (w.accesible) {
      if (!w.chat) sumar(12, "No tiene chat ni asistente en su web");
      if (!w.whatsapp) sumar(8, "No tiene botón de WhatsApp en su web");
      if (!w.reservas && !w.reservaPosible) sumar(12, "No se puede reservar o solicitar información online");
      else if (!w.reservas) sumar(5, "Su web no tiene un sistema claro de reservas");
      if (w.movil === false) sumar(4, "Su web no está adaptada al móvil");
    }
  }

  const opp = input.diagnostico?.oportunidad;
  if (opp === "alta") sumar(10, "La IA valora la oportunidad como alta");
  else if (opp === "media") sumar(4, "La IA valora la oportunidad como media");
  else if (opp === "baja") sumar(-8, "La IA valora la oportunidad como baja");

  const clamped = Math.max(0, Math.min(100, Math.round(total)));
  return {
    total: clamped,
    nivel: clamped >= 65 ? "alta" : clamped >= 40 ? "media" : "baja",
    motivos: motivos.sort((a, b) => b.puntos - a.puntos),
  };
}
