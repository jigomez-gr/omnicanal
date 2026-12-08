"use client"

import { ArrowLeft, Printer } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import type { ProspectLeadRecord, ProspectPreferences } from "@/lib/prospeccion/types"

function formatNum(n: number, dec = 0): string {
  return Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })
}

function durationText(ms: number): string {
  const min = Math.round(ms / 60000)
  if (min < 60) return `${min} minutos`
  const h = Math.floor(min / 60)
  if (h < 48) return `${h} ${h === 1 ? "hora" : "horas"}`
  return `${Math.floor(h / 24)} días`
}

function buildObservedFacts(lead: ProspectLeadRecord): string[] {
  const f = lead.ficha
  const out: string[] = []
  const m = f.misterioso
  if (m?.enviado) {
    const sentDate = new Date(m.enviado)
    const cuando = `${sentDate.toLocaleDateString("es-ES", { weekday: "long" })} a las ${sentDate.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`
    if (m.contestado) {
      const diff = Math.max(0, new Date(m.contestado).getTime() - sentDate.getTime())
      out.push(`Os escribí por WhatsApp como cliente el ${cuando} y la respuesta llegó ${durationText(diff)} después.`)
    } else {
      const diff = Math.max(0, Date.now() - sentDate.getTime())
      out.push(`Os escribí por WhatsApp como cliente el ${cuando} y, ${durationText(diff)} después, seguía sin respuesta.`)
    }
  }

  const quejas = f.diagnostico?.resenas?.quejasAtencion
  const nQuejas = (f.reseñas ?? []).filter((r) => r.quejaAtencion).length
  if (quejas) {
    out.push(quejas)
  } else if (nQuejas > 0) {
    out.push(
      `${nQuejas === 1 ? "Una de vuestras reseñas comenta" : `${nQuejas} de vuestras reseñas comentan`} que cuesta contactar o solicitar información.`,
    )
  }

  const w = f.analisisWeb
  if (!w?.tieneWeb || (w.esRedSocial && !w.accesible)) {
    out.push("No tenéis web propia: casi todo os llega por teléfono o redes.")
  } else if (w.accesible) {
    if (!w.chat) out.push("Vuestra web no tiene chat ni asistente que conteste al momento.")
    if (!w.whatsapp) out.push("En la web no hay un botón directo para escribiros por WhatsApp.")
    if (!w.reservas && !w.reservaPosible) {
      out.push("No se puede solicitar reserva o cita online: hay que llamar o escribir y esperar.")
    }
  }

  const cerrados = (f.horario ?? [])
    .filter((h) => /cerrado/i.test(h))
    .map((h) => h.split(":")[0]?.trim().toLowerCase() ?? "")
    .filter(Boolean)
    .map((d) => (d.endsWith("s") ? d : `${d}s`))

  if (cerrados.length > 0 && cerrados.length < 7) {
    const dias = cerrados.length > 1 ? `${cerrados.slice(0, -1).join(", ")} y ${cerrados[cerrados.length - 1]}` : cerrados[0]
    out.push(`Los ${dias} estáis cerrados: quien os escribe esos días espera al siguiente para tener respuesta.`)
  }

  if (out.length === 0) {
    out.push("Atención inmediata en horario continuo para no perder solicitudes de contratación ni reservas.")
  }

  return out
}

export function PropuestaPrintable({
  lead,
  prefs,
  signerName,
}: {
  lead: ProspectLeadRecord
  prefs: ProspectPreferences
  signerName: string
}) {
  const f = lead.ficha
  const c = { mensajes: 15, perdidos: 20, reservan: 40, valor: 60, ...(f.calculo ?? {}) }
  const mon = prefs.moneda || "€"
  const ia = f.precioIA?.moneda === mon ? f.precioIA : null
  const pr = {
    implantacion: f.precios?.implantacion ?? ia?.implantacion ?? prefs.implantacion,
    cuota: f.precios?.cuota ?? ia?.cuota ?? prefs.cuota,
  }
  const mes = Math.round(c.mensajes * 30 * (c.perdidos / 100) * (c.reservan / 100) * c.valor)
  const clientes = c.valor > 0 ? Math.max(1, Math.ceil(pr.cuota / c.valor)) : 0
  const incluye = String(prefs.incluye || "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
  const hoy = new Date().toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })

  const facts = buildObservedFacts(lead)

  return (
    <div className="min-h-screen bg-stone-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-4xl items-center justify-between px-4 print:hidden">
        <Link href="/promocion">
          <Button type="button" variant="outline" size="sm" className="gap-1.5">
            <ArrowLeft className="size-4" /> Volver a Promoción Artística
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-xs text-stone-500">Haz clic en cualquier texto para editarlo antes de imprimir.</span>
          <Button
            type="button"
            onClick={() => window.print()}
            className="gap-1.5 bg-amber-800 text-white hover:bg-amber-900"
          >
            <Printer className="size-4" /> Imprimir / Guardar PDF
          </Button>
        </div>
      </div>

      <article className="mx-auto max-w-4xl rounded-xl border bg-white p-8 shadow-sm sm:p-12 print:border-0 print:p-6 print:shadow-none">
        <header className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Propuesta · {hoy}
            </p>
            <h1
              contentEditable
              suppressContentEditableWarning
              className="mt-2 text-2xl font-bold leading-tight text-stone-900 outline-none focus:bg-amber-50 sm:text-3xl"
            >
              Un asistente que contesta a vuestros clientes, <em className="text-amber-800">siempre.</em>
            </h1>
            <p
              contentEditable
              suppressContentEditableWarning
              className="mt-2 text-base text-stone-700 outline-none focus:bg-amber-50"
            >
              Para <strong>{lead.nombre}</strong>
            </p>
          </div>
          <div className="text-left text-xs text-stone-600 sm:text-right">
            <p
              contentEditable
              suppressContentEditableWarning
              className="font-bold text-stone-900 outline-none focus:bg-amber-50"
            >
              {signerName}
            </p>
            <p
              contentEditable
              suppressContentEditableWarning
              className="mt-0.5 outline-none focus:bg-amber-50"
            >
              {prefs.contacto || "Tu teléfono o tu correo"}
            </p>
          </div>
        </header>

        <section className="mt-8 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-stone-900">
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">01</span>
            Lo que he visto
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-stone-700">
            {facts.map((h, idx) => (
              <li key={idx} contentEditable suppressContentEditableWarning className="outline-none focus:bg-amber-50">
                {h}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-stone-900">
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">02</span>
            La propuesta
          </h2>
          <p
            contentEditable
            suppressContentEditableWarning
            className="text-sm text-stone-700 outline-none focus:bg-amber-50"
          >
            Un asistente de IA con vuestro nombre que atiende a cada cliente al momento, de día y de noche, y os deja
            todo apuntado para que vosotros solo os ocupéis de atenderle.
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-stone-700">
            {incluye.map((x, idx) => (
              <li key={idx} contentEditable suppressContentEditableWarning className="outline-none focus:bg-amber-50">
                {x}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-stone-900">
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">03</span>
            Lo que se pierde hoy
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border bg-stone-50 p-3">
              <small className="block text-[11px] text-stone-500">Mensajes/llamadas al día</small>
              <strong contentEditable suppressContentEditableWarning className="text-base text-stone-900">
                {formatNum(c.mensajes)}
              </strong>
            </div>
            <div className="rounded-lg border bg-stone-50 p-3">
              <small className="block text-[11px] text-stone-500">Sin contestar a tiempo</small>
              <strong contentEditable suppressContentEditableWarning className="text-base text-stone-900">
                {formatNum(c.perdidos)} %
              </strong>
            </div>
            <div className="rounded-lg border bg-stone-50 p-3">
              <small className="block text-[11px] text-stone-500">Acabarían reservando</small>
              <strong contentEditable suppressContentEditableWarning className="text-base text-stone-900">
                {formatNum(c.reservan)} %
              </strong>
            </div>
            <div className="rounded-lg border bg-stone-50 p-3">
              <small className="block text-[11px] text-stone-500">Valor por cliente</small>
              <strong contentEditable suppressContentEditableWarning className="text-base text-stone-900">
                {formatNum(c.valor)} {mon}
              </strong>
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <span className="text-xs text-amber-900">Al mes, aproximadamente: </span>
            <strong contentEditable suppressContentEditableWarning className="text-lg text-amber-950">
              {formatNum(mes)} {mon}
            </strong>
            <span className="ml-2 text-xs text-amber-900">
              ({formatNum(mes * 12)} {mon} al año)
            </span>
          </div>
          {clientes > 0 && (
            <p
              contentEditable
              suppressContentEditableWarning
              className="text-sm text-stone-700 outline-none focus:bg-amber-50"
            >
              Para que el asistente se pague solo, basta con recuperar {clientes}{" "}
              {clientes === 1 ? "cliente" : "clientes"} al mes.
            </p>
          )}
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-stone-900">
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">04</span>
            La inversión
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border p-4">
              <small className="block text-xs text-stone-500">Puesta en marcha, una vez</small>
              <strong contentEditable suppressContentEditableWarning className="text-2xl text-stone-900">
                {formatNum(pr.implantacion)} {mon}
              </strong>
            </div>
            <div className="rounded-lg border p-4">
              <small className="block text-xs text-stone-500">Cada mes</small>
              <strong contentEditable suppressContentEditableWarning className="text-2xl text-stone-900">
                {formatNum(pr.cuota)} {mon}
              </strong>
            </div>
          </div>
          <p
            contentEditable
            suppressContentEditableWarning
            className="text-xs text-stone-500 outline-none focus:bg-amber-50"
          >
            {prefs.impuestos || ""} Propuesta válida durante 30 días.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-stone-900">
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">05</span>
            Cómo empezamos
          </h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-stone-700">
            <li contentEditable suppressContentEditableWarning className="outline-none focus:bg-amber-50">
              Os enseño la demo con vuestros servicios y vuestro horario, y la probáis desde vuestro móvil.
            </li>
            <li contentEditable suppressContentEditableWarning className="outline-none focus:bg-amber-50">
              La ajustamos a cómo trabajáis: qué contesta, cómo habla y cuándo os pasa la conversación.
            </li>
            <li contentEditable suppressContentEditableWarning className="outline-none focus:bg-amber-50">
              La ponemos en marcha en vuestro WhatsApp/web y la revisamos juntos durante el primer mes.
            </li>
          </ol>
        </section>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-4 text-xs text-stone-500">
          <span contentEditable suppressContentEditableWarning>
            <strong>{signerName}</strong> · {prefs.contacto || ""}
          </span>
          <span>{hoy}</span>
        </footer>
      </article>
    </div>
  )
}
