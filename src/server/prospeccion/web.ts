import "server-only";
import type { WebAnalysisResult } from "@/lib/prospeccion/types";
import {
  decodeText,
  fetchPublicUrl,
  HTML_TYPES,
  type WebTransport,
  WebFetchError,
} from "@/server/web-fetch";

const REDES: readonly (readonly [RegExp, string])[] = [
  [/(^|\.)facebook\.com$/i, "Facebook"],
  [/(^|\.)instagram\.com$/i, "Instagram"],
  [/(^|\.)tiktok\.com$/i, "TikTok"],
  [/(^|\.)wa\.me$/i, "WhatsApp"],
  [/(^|\.)google\.com$/i, "Google"],
  [/(^|\.)business\.site$/i, "Google (web gratuita)"],
  [/(^|\.)doctoralia\.es$/i, "Doctoralia"],
];

const CHATS: readonly (readonly [string, RegExp])[] = [
  ["Tawk.to", /tawk\.to/i],
  ["Crisp", /crisp\.chat/i],
  ["Intercom", /intercom(cdn)?\.(io|com)|widget\.intercom/i],
  ["Tidio", /tidio(chat)?\.co|code\.tidio/i],
  ["Zendesk", /zopim|zdassets\.com|zendesk\.com\/embeddable/i],
  ["LiveChat", /livechatinc\.com|cdn\.livechat/i],
  ["HubSpot", /js\.usemessages\.com|hs-scripts\.com/i],
  ["Drift", /js\.driftt\.com|drift\.com\/include/i],
  ["Smartsupp", /smartsuppchat|smartsupp\.com/i],
  ["JivoChat", /jivosite|jivochat/i],
  ["Chatra", /chatra\.io/i],
  ["Olark", /olark\.com/i],
  ["Freshchat", /wchat\.freshchat|freshworks\.com\/live-chat/i],
  ["Botpress", /botpress\.(cloud|com)/i],
  ["Voiceflow", /voiceflow\.com/i],
  ["Landbot", /landbot\.io/i],
  ["Chatbase", /chatbase\.co/i],
  ["ManyChat", /manychat\.com/i],
  ["Userlike", /userlike/i],
  ["Gorgias", /gorgias\.(chat|io)/i],
  ["Chatfuel", /chatfuel/i],
  ["Kommo", /kommo\.com|amocrm/i],
  ["GoHighLevel", /leadconnectorhq|msgsndr\.com/i],
  ["Asistente de IA", /chatbot|asistente virtual|ai-chat|chat-widget/i],
];

const RESERVAS: readonly (readonly [string, RegExp])[] = [
  ["Doctoralia", /doctoralia\./i],
  ["Booksy", /booksy\.com/i],
  ["Treatwell", /treatwell\./i],
  ["Fresha", /fresha\.com/i],
  ["Calendly", /calendly\.com/i],
  ["SimplyBook", /simplybook\./i],
  ["Setmore", /setmore\.com/i],
  ["Acuity", /acuityscheduling\.com/i],
  ["Cal.com", /cal\.com\//i],
  ["Reservio", /reservio\./i],
  ["Timify", /timify\.com/i],
  ["TheFork", /thefork\.|eltenedor\./i],
  ["CoverManager", /covermanager\.com/i],
  ["OpenTable", /opentable\./i],
  ["Resy", /resy\.com/i],
  ["Zenchef", /zenchef\./i],
  ["Bookeo", /bookeo\.com/i],
  ["Square Citas", /squareup\.com\/appointments/i],
  ["Google Reservas", /calendar\.app\.google|calendar\.google\.com\/calendar\/appointments/i],
  ["Wix Bookings", /wix-bookings|book-online/i],
  ["Amelia", /ameliabooking|amelia-booking/i],
  ["Bookly", /bookly/i],
];

const TEXTO_RESERVA =
  /(reserva(r)? (tu |una )?cita|pide (tu )?cita|pedir cita|cita online|cita previa online|reserva online|reservar online|reservar ahora|reserva ahora|book now|book online|agenda tu cita|solicitar cita|comprar entradas|venta de entradas)/i;
const ENLACE_CONTACTO =
  /contact|contacto|contacta|contactar|contratacion|contratación|management|booking|representante|manager|agencia|prensa|cultura|subvencion|programacion|programación|donde-estamos|dónde-estamos|localizacion|ubicacion|encuentranos/i;
const ENLACE_LEGAL = /aviso-legal|aviso_legal|avisolegal|legal|privacidad|privacy/i;
const CORREO_FALSO =
  /(\.(png|jpe?g|gif|webp|svg|css|js)$)|sentry|wixpress|example\.|domain\.com|dominio\.com|tudominio|tuempresa|email\.com|correo\.com|@2x|godaddy|yourdomain|nombre@|usuario@|user@|test@|wordpress\.com|mysite|sitio\.com/i;

const ENTIDADES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  euro: "€",
  laquo: "«",
  raquo: "»",
  middot: "·",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  iexcl: "¡",
  iquest: "¿",
  ordf: "ª",
  ordm: "º",
  deg: "°",
  copy: "©",
  reg: "®",
  ccedil: "ç",
  Ccedil: "Ç",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  bull: "•",
};

const ACENTOS: Record<string, string> = {
  acute: "\u0301",
  tilde: "\u0303",
  uml: "\u0308",
  grave: "\u0300",
  circ: "\u0302",
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([A-Za-z])(acute|tilde|uml|grave|circ);/g, (_, l: string, a: string) =>
      (l + (ACENTOS[a] ?? "")).normalize("NFC"),
    )
    .replace(/&([A-Za-z]+);/g, (m, n: string) => ENTIDADES[n] ?? m);
}

function decodeCloudflareEmail(hex: string): string {
  try {
    const k = parseInt(hex.slice(0, 2), 16);
    let out = "";
    for (let i = 2; i < hex.length; i += 2) {
      out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ k);
    }
    return out;
  } catch {
    return "";
  }
}

function visibleText(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function extractEmails(html: string): string[] {
  const found = new Set<string>();
  const text = decodeEntities(html).replace(/\s*(\[at\]|\(at\)|\[arroba\]|\(arroba\))\s*/gi, "@");
  for (const m of text.matchAll(/mailto:([^"'?>\s]+)/gi)) {
    try {
      found.add(decodeURIComponent(m[1]));
    } catch {
      found.add(m[1]);
    }
  }
  for (const m of text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) {
    found.add(m[0]);
  }
  for (const m of html.matchAll(/data-cfemail="([0-9a-f]+)"/gi)) {
    found.add(decodeCloudflareEmail(m[1]));
  }
  return [...found]
    .map((c) => c.trim().toLowerCase().replace(/^[.\-_]+|[.\-_]+$/g, ""))
    .filter((c) => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(c) && !CORREO_FALSO.test(c));
}

function extractPhones(html: string): string[] {
  const found = new Set<string>();
  for (const m of html.matchAll(/tel:([^"'?>\s]+)/gi)) {
    const clean = decodeURIComponent(m[1]).replace(/[^\d+]/g, "");
    if (clean.replace(/\D/g, "").length >= 9) found.add(clean);
  }
  const visible = visibleText(html);
  for (const m of visible.matchAll(
    /(?:\+34[\s.-]?)?(?:[6789]\d{2}[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}|[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3})\b|(?:\+?1[\s.-]?)?\(?(?:787|939)\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
  )) {
    const digits = m[0].replace(/\D/g, "");
    if (digits.length >= 9 && digits.length <= 12) {
      found.add(m[0].replace(/\s+/g, " ").trim());
    }
  }
  return [...found].slice(0, 4);
}

function extractLinks(html: string, base: string): { url: URL; texto: string }[] {
  const out: { url: URL; texto: string }[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const url = new URL(m[1], base);
      const texto = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      out.push({ url, texto });
    } catch {
      // ignore malformed links
    }
  }
  return out;
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function firstMatch(list: readonly (readonly [string, RegExp])[], html: string): string | null {
  for (const [name, re] of list) {
    if (re.test(html)) return name;
  }
  return null;
}

export type AnalyzeWebDeps = {
  transport?: WebTransport;
  resolveHost?: (hostname: string) => Promise<{ address: string; family: number }[]>;
};

async function safeDownloadHtml(
  url: string,
  deps: AnalyzeWebDeps,
  timeoutMs = 9000,
): Promise<{ ok: true; html: string; url: string } | { ok: false; error: string }> {
  try {
    const res = await fetchPublicUrl(url, {
      accept: [...HTML_TYPES, "text/plain"],
      timeoutMs,
      maxBytes: 2 * 1024 * 1024,
      fetchImpl: deps.transport,
      resolveHost: deps.resolveHost,
    });
    return { ok: true, html: decodeText(res), url: res.url };
  } catch (err) {
    if (err instanceof WebFetchError) {
      return { ok: false, error: err.userMessage };
    }
    return { ok: false, error: "No se ha podido leer la web." };
  }
}

export async function analyzeProspectWebsite(
  webUrl: string,
  deps: AnalyzeWebDeps = {},
): Promise<WebAnalysisResult> {
  const empty: WebAnalysisResult = {
    tieneWeb: false,
    accesible: false,
    esRedSocial: null,
    https: false,
    movil: null,
    chat: null,
    whatsapp: null,
    reservas: null,
    reservaPosible: false,
    correos: [],
    telefonos: [],
    redes: {},
    titulo: "",
    descripcion: "",
    texto: "",
    textoContratacion: "",
    paginasLeidas: [],
  };

  if (!webUrl.trim()) return empty;

  const host = domainOf(webUrl);
  const social = REDES.find(([re]) => re.test(host));
  const result: WebAnalysisResult = {
    ...empty,
    tieneWeb: true,
    https: webUrl.trim().toLowerCase().startsWith("https"),
    esRedSocial: social ? social[1] : null,
  };
  if (social && social[1] !== "Google (web gratuita)" && social[1] !== "Doctoralia") {
    return result;
  }

  const home = await safeDownloadHtml(webUrl.trim(), deps, 9000);
  if (!home.ok) {
    return { ...result, error: home.error };
  }

  result.accesible = true;
  result.https = home.url.startsWith("https");
  result.paginasLeidas.push(home.url);

  const html = home.html;
  result.titulo = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim());
  result.descripcion = decodeEntities(
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i)?.[1] ?? "",
  );
  result.texto = visibleText(html).slice(0, 2500);

  const viewport = html.match(/<meta[^>]+name=["']viewport["'][^>]*>/i)?.[0] ?? "";
  result.movil = /width\s*=\s*device-width/i.test(viewport);

  const links = extractLinks(html, home.url);
  const homeDomain = domainOf(home.url);
  const sameSite = (u: URL) => domainOf(u.href) === homeDomain;

  const contactLink = links.find(
    (e) => sameSite(e.url) && (ENLACE_CONTACTO.test(e.url.pathname) || /contact|contrataci|management|booking|representa/i.test(e.texto)),
  );
  const legalLink = links.find(
    (e) => sameSite(e.url) && (ENLACE_LEGAL.test(e.url.pathname) || /aviso legal/i.test(e.texto)),
  );

  let allHtml = html;
  const emails = extractEmails(html);
  const phones = extractPhones(html);

  if (contactLink && contactLink.url.href !== home.url) {
    const sub = await safeDownloadHtml(contactLink.url.href, deps, 7000);
    if (sub.ok) {
      allHtml += sub.html;
      emails.push(...extractEmails(sub.html));
      phones.push(...extractPhones(sub.html));
      result.textoContratacion = visibleText(sub.html).slice(0, 2500);
      result.paginasLeidas.push(sub.url);
    }
  }

  if (emails.length === 0 && legalLink && legalLink.url.href !== home.url) {
    const sub = await safeDownloadHtml(legalLink.url.href, deps, 7000);
    if (sub.ok) {
      emails.push(...extractEmails(sub.html));
      phones.push(...extractPhones(sub.html));
      result.paginasLeidas.push(sub.url);
    }
  }

  const rootDomain = homeDomain.split(".").slice(-2).join(".");
  result.correos = [...new Set(emails)]
    .sort((a, b) => (b.endsWith(rootDomain) ? 1 : 0) - (a.endsWith(rootDomain) ? 1 : 0))
    .slice(0, 4);
  result.telefonos = [...new Set(phones)].slice(0, 4);

  const nonAiChat = firstMatch(CHATS.slice(0, -1), allHtml);
  const aiChatRegex = CHATS[CHATS.length - 1]?.[1];
  result.chat = nonAiChat || (aiChatRegex?.test(allHtml.replace(/<[^>]+>/g, " ")) ? "Asistente de IA" : null);

  const wa = allHtml.match(
    /(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=|web\.whatsapp\.com\/send\/?\?phone=|whatsapp:\/\/send\/?\?phone=)\+?(\d{6,15})/i,
  );
  if (wa) result.whatsapp = { numero: wa[1] };
  else if (/joinchat|wa\.me\/|api\.whatsapp\.com|click-to-chat|whatsapp-button|wa-chat|ht-ctc/i.test(allHtml)) {
    result.whatsapp = { numero: null };
  }

  result.reservas = firstMatch(RESERVAS, allHtml);
  if (!result.reservas) {
    result.reservaPosible =
      links.some((e) => TEXTO_RESERVA.test(e.texto)) ||
      /<button[^>]*>[^<]*(reserva|pide cita|pedir cita|book)/i.test(allHtml);
  }

  for (const link of links) {
    const h = domainOf(link.url.href);
    if (/instagram\.com$/.test(h) && !result.redes.instagram && link.url.pathname.length > 1) {
      result.redes.instagram = link.url.href;
    }
    if (
      /facebook\.com$/.test(h) &&
      !result.redes.facebook &&
      link.url.pathname.length > 1 &&
      !/sharer/.test(link.url.href)
    ) {
      result.redes.facebook = link.url.href;
    }
  }

  return result;
}
