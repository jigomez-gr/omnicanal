import type { ProspectDetail } from "./types";

export function buildDemoPrompt(
  d: ProspectDetail,
  activityContext?: { nombre?: string; promptIa?: string; esFlamenco?: boolean } | null,
): string {
  const ciudad =
    (d.direccion || "")
      .split(",")
      .slice(-2, -1)[0]
      ?.replace(/\d{4,5}/, "")
      .trim() || "";
  const tipo = (d.tipo || activityContext?.nombre || "").toLowerCase();
  const w = d.analisisWeb;
  const webPropia = Boolean(d.web && !(w.esRedSocial && !w.accesible));

  const lineas: string[] = [
    `Adapta esta app a «${d.nombre}», ${tipo ? `un perfil de ${tipo}` : "un negocio"}${ciudad ? ` de ${ciudad}` : ""}.`,
    ...(activityContext && activityContext.esFlamenco === false && activityContext.promptIa
      ? [`Contexto de la solución: ${activityContext.promptIa}`]
      : []),
    "",
    "- Pon su nombre en la web, en el panel y en el asistente.",
    webPropia
      ? `- Entra en su web y coge los servicios, los precios, el equipo y los colores: ${d.web}. Si algo no aparece, invéntalo de forma realista y márcalo para revisarlo.`
      : "- No tiene web propia: inventa servicios y precios realistas para este tipo de perfil y márcalos para revisarlos.",
  ];

  if (d.horario && d.horario.length > 0) {
    lineas.push(`- Su horario: ${d.horario.join("; ")}.`);
  }
  if (d.telefono || d.direccion) {
    lineas.push(`- Su teléfono y su dirección: ${[d.telefono, d.direccion].filter(Boolean).join(" · ")}.`);
  }
  const bueno = d.diagnostico?.resenas?.bueno ?? [];
  if (bueno.length > 0) {
    lineas.push(`- Lo que más valoran sus clientes (úsalo en los textos de la web): ${bueno.join("; ")}.`);
  }

  const resolver: string[] = [];
  if ((d.reseñas ?? []).some((r) => r.quejaAtencion) || d.diagnostico?.resenas?.quejasAtencion) {
    resolver.push("que ningún cliente se quede sin respuesta (sus reseñas mencionan que cuesta contactar)");
  }
  if (w.accesible && !w.chat) resolver.push("contestar al momento en su web");
  if (!w.whatsapp) resolver.push("atender y gestionar consultas por WhatsApp");
  if (w.accesible && !w.reservas) resolver.push("pedir cita o solicitar reserva sin llamar");
  if (d.misterioso?.enviado) resolver.push("contestar en segundos, también por la noche y en fin de semana");

  if (resolver.length > 0) {
    lineas.push(`- Que la demo enseñe cómo resuelve esto: ${resolver.join("; ")}.`);
  }

  lineas.push("", "No cambies cómo funciona la app: solo los datos, los textos y el aspecto. Cuando acabes, dime cómo abrirla.");
  return lineas.join("\n");
}
