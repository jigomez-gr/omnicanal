import { beforeAll, describe, expect, it } from "vitest";
import { buildDemoPrompt } from "@/lib/prospeccion/demo-prompt";
import { markReviewComplaints, scoreProspect } from "@/lib/prospeccion/scoring";
import { renderActivityMessageTemplate } from "@/lib/prospeccion/types";
import { AuthError } from "@/server/errors";
import { analyzeProspectWebsite } from "@/server/prospeccion/web";
import { createBusiness, createUser, type TestUser } from "@/test/factories";
import {
  createProspectActivityType,
  deleteProspectActivityType,
  deleteProspectLead,
  exportProspectLeadsExcel,
  generateProspectDiagnostic,
  generateProspectMeeting,
  generateProspectPrice,
  getProspectPreferences,
  inspectProspectDetail,
  listProspectActivityTypes,
  listProspectLeads,
  saveProspectPreferences,
  saveProspectToCrm,
  searchProspectsArtists,
  searchProspectsEntities,
  searchProspectsPlaces,
  updateProspectActivityType,
  updateProspectLead,
  upsertProspectLead,
} from "./prospeccion";

describe("Asistente de Buscar Clientes (Prospección)", () => {
  let owner: TestUser;
  let agent: TestUser;

  beforeAll(async () => {
    await createBusiness({ name: "Soniquete con Arte Test" });
    owner = await createUser("owner", { name: "Propietario Test" });
    agent = await createUser("agent", { name: "Agente Test" });
  });

  it("[PROS-06] niega el acceso a roles sin permiso de envíos/promoción", async () => {
    await expect(
      searchProspectsPlaces(
        agent.actor,
        { tipo: "tablao", ciudad: "Madrid" },
        { apiKey: "fake-key" },
      ),
    ).rejects.toThrow(AuthError);

    await expect(
      saveProspectToCrm(agent.actor, {
        mode: "salas",
        nombre: "Sala No Permitida",
      }),
    ).rejects.toThrow(AuthError);
  });

  it("[PROS-01][PROS-02] busca salas en Google Places simulado y filtra cerradas permanentemente", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          places: [
            {
              id: "place_1",
              displayName: { text: "Tablao El Duende" },
              primaryTypeDisplayName: { text: "Tablao flamenco" },
              formattedAddress: "Calle Mayor 10, 28013 Madrid, España",
              rating: 4.8,
              userRatingCount: 250,
              nationalPhoneNumber: "910 123 456",
              websiteUri: "https://elduende.example.org",
              businessStatus: "OPERATIONAL",
            },
            {
              id: "place_closed",
              displayName: { text: "Sala Cerrada" },
              businessStatus: "CLOSED_PERMANENTLY",
            },
          ],
          nextPageToken: "next_tok_2",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const res = await searchProspectsPlaces(
      owner.actor,
      { tipo: "tablao flamenco", ciudad: "Madrid", pais: "España" },
      { apiKey: "fake-google-key", fetchImpl: fakeFetch },
    );

    expect(res.negocios).toHaveLength(1);
    expect(res.negocios[0]?.nombre).toBe("Tablao El Duende");
    expect(res.siguiente).toBe("next_tok_2");
  });

  it("[PROS-01][PROS-02] busca artistas flamencos y entidades con OpenRouter simulado", async () => {
    const fakeArtistsFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  '```json\n{"artistas":[{"nombre":"Carmen La Trianera","disciplina":"Cantaor","residencia":"Sevilla","importancia":"Consolidado","palos":["Soleá","Bulerías"],"web":"https://carmen.example.org","representante":"Agencia Compás","email":"booking@carmen.example.org","telefono":"600111222","resumen":"Cantaora de Triana."}]}\n```',
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const artRes = await searchProspectsArtists(
      owner.actor,
      { disciplina: "Cantaor", residencia: "Sevilla" },
      { apiKey: "fake-or", model: "anthropic/claude-haiku-4.5", fetchImpl: fakeArtistsFetch },
    );

    expect(artRes.negocios).toHaveLength(1);
    expect(artRes.negocios[0]?.representante).toBe("Agencia Compás");
    expect(artRes.negocios[0]?.palos).toEqual(["Soleá", "Bulerías"]);

    const fakeEntitiesFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  entidades: [
                    {
                      nombre: "Ateneo Flamenco de Jerez",
                      categoria: "Ateneo Cultural",
                      ubicacion: "Jerez de la Frontera",
                      organismo: "Junta Directiva",
                      subvenciones_actividad: "Ciclo de saetas y cante jondo",
                      responsable: "María Gómez",
                      web: "https://ateneojerez.example.org",
                      email: "cultura@ateneojerez.example.org",
                      telefono: "956000111",
                      resumen: "Programación anual.",
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const entRes = await searchProspectsEntities(
      owner.actor,
      { categoria: "Ateneo Cultural", ambito: "Jerez" },
      { apiKey: "fake-or", model: "anthropic/claude-haiku-4.5", fetchImpl: fakeEntitiesFetch },
    );

    expect(entRes.negocios).toHaveLength(1);
    expect(entRes.negocios[0]?.responsable).toBe("María Gómez");
  });

  it("[PROS-03][PROS-06] bloquea URLs privadas (SSRF) y analiza webs públicas extrayendo emails y redes", async () => {
    const blockedIp = await analyzeProspectWebsite("http://127.0.0.1/interno");
    expect(blockedIp.accesible).toBe(false);
    expect(blockedIp.error).toContain("pública");

    const blockedPort = await analyzeProspectWebsite("http://127.0.0.1:8080/interno");
    expect(blockedPort.accesible).toBe(false);
    expect(blockedPort.error).toContain("puertos");

    const htmlHome = `
      <html>
        <head><title>Tablao Test</title><meta name="viewport" content="width=device-width, initial-scale=1"></head>
        <body>
          <a href="/contacto">Contacto y Contratación</a>
          <a href="https://instagram.com/tablaotest">Instagram</a>
          <a href="https://wa.me/34600999888">WhatsApp</a>
        </body>
      </html>`;
    const htmlContact = `
      <html><body>
        <p>Contratación: info@tablaotest.es · Tel: 910 222 333</p>
      </body></html>`;

    const analyzed = await analyzeProspectWebsite("https://tablaotest.es", {
      resolveHost: async () => [{ address: "93.184.216.34", family: 4 }],
      transport: async (url) => {
        const body = url.includes("/contacto") ? htmlContact : htmlHome;
        return new Response(body, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    });

    expect(analyzed.accesible).toBe(true);
    expect(analyzed.correos).toContain("info@tablaotest.es");
    expect(analyzed.telefonos).toContain("910 222 333");
    expect(analyzed.whatsapp?.numero).toBe("34600999888");
    expect(analyzed.redes.instagram).toBe("https://instagram.com/tablaotest");

    const reviews = markReviewComplaints([
      { autor: "Ana", nota: 2, cuando: "hace 1 semana", texto: "Llamé varias veces y nadie contesta." },
    ]);
    const score = scoreProspect({ resenas: 210, reviews, analisisWeb: analyzed });
    expect(score.total).toBeGreaterThanOrEqual(50);
  });

  it("[PROS-05] guarda salas y artistas+representantes en el CRM sin duplicados", async () => {
    const savedVenue = await saveProspectToCrm(owner.actor, {
      mode: "salas",
      nombre: "Tablao Prospección Única",
      tipo: "Tablao flamenco",
      direccion: "Calle Alcalá 40, 28014 Madrid, España",
      web: "https://tablaounica.example.org",
      correo: "programacion@tablaounica.example.org",
      telefono: "600333444",
      responsable: "Luis Programador",
    });
    expect(savedVenue.alreadyExisted).toBe(false);
    expect(savedVenue.entityType).toBe("venue");

    const duplicateVenue = await saveProspectToCrm(owner.actor, {
      mode: "salas",
      nombre: "Tablao Prospección Única",
    });
    expect(duplicateVenue.alreadyExisted).toBe(true);
    expect(duplicateVenue.id).toBe(savedVenue.id);

    const savedArtist = await saveProspectToCrm(owner.actor, {
      mode: "artistas",
      nombre: "Rafaela de Córdoba Prospección",
      tipo: "Bailaor",
      residencia: "Córdoba",
      palos: ["Alegrías", "Soleá"],
      representante: "Management Flamenco Sur",
      agencia: "Flamenco Sur SL",
      correo: "rafaela@flamencosur.example.org",
      telefono: "600555666",
    });
    expect(savedArtist.alreadyExisted).toBe(false);
    expect(savedArtist.entityType).toBe("artist");

    const duplicateArtist = await saveProspectToCrm(owner.actor, {
      mode: "artistas",
      nombre: "Rafaela de Córdoba Prospección",
    });
    expect(duplicateArtist.alreadyExisted).toBe(true);
    expect(duplicateArtist.id).toBe(savedArtist.id);
  });

  it("[PROS-03] inspecciona una ficha de artista combinando web y extracción IA", async () => {
    const detail = await inspectProspectDetail(
      owner.actor,
      {
        id: "art_test_1",
        mode: "artistas",
        nombre: "Diego del Compás",
        tipo: "Guitarrista",
        direccion: "Jerez",
        web: "https://diegocompas.example.org",
        telefono: "",
        telefonoInternacional: "",
        maps: "",
        valoracion: null,
        resenas: 0,
        estadoNegocio: "OPERATIONAL",
      },
      {
        resolveHost: async () => [{ address: "93.184.216.34", family: 4 }],
        transport: async () =>
          new Response(
            "<html><body><p>Contratación con Pepe Manager (pepe@diegocompas.example.org, 611222333)</p></body></html>",
            { status: 200, headers: { "Content-Type": "text/html" } },
          ),
        apiKey: "fake-or",
        model: "anthropic/claude-haiku-4.5",
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      representante: "Pepe Manager",
                      agencia: "Compás Booking",
                      emailContratacion: "pepe@diegocompas.example.org",
                      telefonoContratacion: "611222333",
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      },
    );

    expect(detail.representante).toBe("Pepe Manager");
    expect(detail.agencia).toBe("Compás Booking");
    expect(detail.correo).toBe("pepe@diegocompas.example.org");
    expect(detail.telefono).toBe("611222333");
  });

  it("[PROS-08][PROS-10][PROS-11] persiste seguimiento de leads, preferencias y exporta a Excel (.xlsx)", async () => {
    const savedPrefs = await saveProspectPreferences(owner.actor, {
      moneda: "€",
      implantacion: 1100,
      cuota: 190,
      incluye: "Asistente 24h\nAgenda automática",
      contacto: "soniquete@soniqueteflamenco.com",
      impuestos: "IVA no incluido.",
    });
    expect(savedPrefs.implantacion).toBe(1100);
    const loadedPrefs = await getProspectPreferences(owner.actor);
    expect(loadedPrefs.cuota).toBe(190);

    const lead = await upsertProspectLead(owner.actor, {
      id: "lead_sala_1",
      mode: "salas",
      nombre: "Tablao Seguimiento Test",
      tipo: "Tablao flamenco",
      direccion: "Sevilla, España",
      telefono: "600777888",
      telefonoInternacional: "+34600777888",
      correo: "hola@tablaoseguimiento.es",
      web: "https://tablaoseguimiento.es",
      maps: "",
      valoracion: 4.9,
      resenas: 120,
      estadoNegocio: "OPERATIONAL",
      analisisWeb: {
        tieneWeb: true,
        accesible: true,
        esRedSocial: null,
        https: true,
        movil: true,
        chat: null,
        whatsapp: null,
        reservas: null,
        reservaPosible: false,
        correos: ["hola@tablaoseguimiento.es"],
        telefonos: ["600777888"],
        redes: {},
        titulo: "Tablao Seguimiento",
        descripcion: "",
        texto: "",
        textoContratacion: "",
        paginasLeidas: ["https://tablaoseguimiento.es"],
      },
      puntuacion: { total: 65, nivel: "alta", motivos: [] },
    });

    const updated = await updateProspectLead(owner.actor, {
      externalId: lead.externalId,
      estado: "propuesta",
      proximoPaso: "Enviar PDF mañana",
      notas: "Muy interesados",
      calculo: { mensajes: 20, perdidos: 25, reservan: 50, valor: 80 },
      precios: { implantacion: 1200, cuota: 200 },
      preparacion: { demo: true, movil: true },
      addHistory: { tipo: "llamada", texto: "Llamada inicial positiva" },
    });

    expect(updated.estado).toBe("propuesta");
    expect(updated.proximoPaso).toBe("Enviar PDF mañana");
    expect(updated.ficha.precios?.implantacion).toBe(1200);
    expect(updated.ficha.historial).toHaveLength(1);

    const list = await listProspectLeads(owner.actor);
    expect(list.some((l) => l.id === lead.id)).toBe(true);

    const excel = await exportProspectLeadsExcel(owner.actor);
    expect(excel.filename).toMatch(/\.xlsx$/);
    // Firma PK de archivo ZIP/XLSX válido
    expect(excel.buffer.subarray(0, 2).toString("utf8")).toBe("PK");

    await deleteProspectLead(owner.actor, lead.id);
    const listAfter = await listProspectLeads(owner.actor);
    expect(listAfter.some((l) => l.id === lead.id)).toBe(false);
  });

  it("[PROS-09] genera prompt de demo, guion de reunión y precio recomendado IA", async () => {
    const detail: Parameters<typeof buildDemoPrompt>[0] = {
      id: "ent_demo_1",
      mode: "entidades",
      nombre: "Peña Flamenca El Compás",
      tipo: "Peña Flamenca",
      direccion: "Calle Triana 5, 41010 Sevilla, España",
      telefono: "954111222",
      telefonoInternacional: "+34954111222",
      web: "https://penaelcompas.es",
      maps: "",
      valoracion: 4.7,
      resenas: 90,
      estadoNegocio: "OPERATIONAL",
      analisisWeb: {
        tieneWeb: true,
        accesible: true,
        esRedSocial: null,
        https: true,
        movil: true,
        chat: null,
        whatsapp: null,
        reservas: null,
        reservaPosible: false,
        correos: [],
        telefonos: [],
        redes: {},
        titulo: "Peña",
        descripcion: "",
        texto: "",
        textoContratacion: "",
        paginasLeidas: [],
      },
      puntuacion: { total: 55, nivel: "media", motivos: [] },
    };

    const prompt = buildDemoPrompt(detail);
    expect(prompt).toContain("Peña Flamenca El Compás");
    expect(prompt).toContain("Sevilla");

    const meeting = await generateProspectMeeting(
      owner.actor,
      { detail },
      {
        apiKey: "fake-or",
        model: "anthropic/claude-haiku-4.5",
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      llamada: "Hola, os llamo de Soniquete con Arte...",
                      visita: "Buenos días, vengo a enseñaros...",
                      preguntas: ["¿Cuántos mensajes recibís?", "¿Quién contesta?"],
                      objeciones: [{ objecion: "No tenemos tiempo", respuesta: "Son 10 minutos." }],
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      },
    );
    expect(meeting.llamada).toContain("Soniquete");
    expect(meeting.objeciones).toHaveLength(1);

    const price = await generateProspectPrice(
      owner.actor,
      {
        detail,
        calculo: { mensajes: 20, perdidos: 25, reservan: 40, valor: 100 },
        moneda: "€",
      },
      {
        apiKey: "fake-or",
        model: "anthropic/claude-haiku-4.5",
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      porcentajeRecuperado: 40,
                      ventasRecuperadasAno: 28800,
                      horasAhorradasAno: 365,
                      costeHora: 15,
                      implantacion: 1200,
                      cuota: 200,
                      tamano: "mediano",
                      explicacion: "Cálculo prudente basado en su volumen.",
                      preguntas: ["¿Cuál es vuestro caché medio?"],
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      },
    );
    expect(price.implantacion).toBeGreaterThan(0);
    expect(price.cuota).toBeGreaterThan(0);
    expect(price.moneda).toBe("€");
  });

  it("soporta búsquedas y guardado en CRM para giras en Puerto Rico (+1 787 / 939 y país PR)", async () => {
    let capturedBody = "";
    const fakePlacesPr: typeof fetch = async (_url, init) => {
      capturedBody = String(init?.body ?? "");
      return new Response(
        JSON.stringify({
          places: [
            {
              id: "place_pr_1",
              displayName: { text: "Centro de Bellas Artes Luis A. Ferré" },
              primaryTypeDisplayName: { text: "Teatro" },
              formattedAddress: "Av. Juan Ponce de León, San Juan, 00907, Puerto Rico",
              rating: 4.9,
              userRatingCount: 400,
              internationalPhoneNumber: "+1 787-620-4444",
              websiteUri: "https://cba.pr.gov",
              businessStatus: "OPERATIONAL",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const res = await searchProspectsPlaces(
      owner.actor,
      { tipo: "Teatros o Salas Musicales", ciudad: "San Juan", pais: "Puerto Rico" },
      { apiKey: "fake-google-key", fetchImpl: fakePlacesPr },
    );

    expect(JSON.parse(capturedBody).regionCode).toBe("PR");
    expect(res.negocios).toHaveLength(1);

    const webPr = await analyzeProspectWebsite("https://cba.pr.gov", {
      resolveHost: async () => [{ address: "93.184.216.34", family: 4 }],
      transport: async () =>
        new Response("<html><body><p>Boletería: (787) 620-4444 · info@cba.pr.gov</p></body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        }),
    });
    expect(webPr.telefonos).toContain("(787) 620-4444");

    const savedPr = await saveProspectToCrm(owner.actor, {
      mode: "salas",
      nombre: "Teatro Tapia San Juan PR",
      tipo: "Teatro",
      direccion: "Calle Fortaleza, Viejo San Juan, Puerto Rico",
      pais: "Puerto Rico",
      telefono: "+1 787-722-0407",
    });
    expect(savedPr.alreadyExisted).toBe(false);
    expect(savedPr.entityType).toBe("venue");
  });

  it("[PROS-13][PROS-14] mantiene Tipos / Actividades protegiendo Flamenco y busca por tipo personalizado", async () => {
    const initial = await listProspectActivityTypes(owner.actor);
    const flamenco = initial.find((t) => t.esFlamenco);
    expect(flamenco).toBeDefined();

    // No permite borrar el tipo base de flamenco
    await expect(deleteProspectActivityType(owner.actor, flamenco!.id)).rejects.toThrow();

    // Crear un tipo nuevo (p. ej. Clínicas dentales)
    const created = await createProspectActivityType(owner.actor, {
      nombre: "Clínicas dentales",
      tiposNegocio: ["Clínica dental", "Ortodoncia"],
      paisPorDefecto: "España",
      ciudadesSugeridas: ["Madrid", "Valencia"],
      enfoqueIa: "Clínicas con alta demanda de citas por WhatsApp.",
    });
    expect(created.nombre).toBe("Clínicas dentales");
    expect(created.esFlamenco).toBe(false);

    const updated = await updateProspectActivityType(owner.actor, {
      id: created.id,
      nombre: "Clínicas y Salud",
      tiposNegocio: ["Clínica dental", "Fisioterapia"],
      paisPorDefecto: "Puerto Rico",
      ciudadesSugeridas: ["San Juan"],
    });
    expect(updated.nombre).toBe("Clínicas y Salud");
    expect(updated.paisPorDefecto).toBe("Puerto Rico");

    let capturedPrompt = "";
    const customFetch: typeof fetch = async (_url, init) => {
      capturedPrompt = String(init?.body ?? "");
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  artistas: [
                    {
                      nombre: "Clínica Dental Caribe",
                      disciplina: "Odontología",
                      residencia: "San Juan, Puerto Rico",
                      importancia: "Mediano",
                      palos: ["Ortodoncia", "Implantes"],
                      web: "https://clinicacaribe.pr",
                      representante: "Dra. Sofía Pérez",
                      email: "citas@clinicacaribe.pr",
                      telefono: "+1 787-555-0199",
                      resumen: "Clínica dental en San Juan.",
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const res = await searchProspectsArtists(
      owner.actor,
      { residencia: "San Juan", activityTypeId: created.id },
      { apiKey: "fake-or", model: "anthropic/claude-haiku-4.5", fetchImpl: customFetch },
    );

    expect(capturedPrompt).toContain("Clínicas y Salud");
    expect(res.negocios).toHaveLength(1);
    expect(res.negocios[0]?.activityTypeName).toBe("Clínicas y Salud");

    await deleteProspectActivityType(owner.actor, created.id);
    const afterDelete = await listProspectActivityTypes(owner.actor);
    expect(afterDelete.some((t) => t.id === created.id)).toBe(false);
  });

  it("[PROS-15] usa promptIa, mensajeBase y contactoFirma propios en diagnóstico sin mencionar flamenco", async () => {
    const yogaAct = await createProspectActivityType(owner.actor, {
      nombre: "Escuelas de Yoga en Puerto Rico",
      tiposNegocio: ["Escuelas de Yoga"],
      paisPorDefecto: "Puerto Rico",
      ciudadesSugeridas: ["San Juan", "Carolina"],
      promptIa: "Ofrecemos asistentes IA de ReagrupamientoAI para automatizar reservas de clases de yoga.",
      mensajeBase: "Hola {nombre} en {ciudad}, somos ReagrupamientoAI.",
      contactoFirma: "reagrupamientoAI@reagrupamientoAI.com · reagrupamientoAI.com",
    });

    const rendered = renderActivityMessageTemplate(yogaAct.mensajeBase, {
      nombre: "En Balance",
      direccion: "Av. Roberto Sánchez Vilella, Carolina, 00984, Puerto Rico",
    });
    expect(rendered).toBe("Hola En Balance en Carolina, somos ReagrupamientoAI.");

    let capturedBody = "";
    const diag = await generateProspectDiagnostic(
      owner.actor,
      {
        detail: {
          id: "place_yoga_1",
          mode: "salas",
          nombre: "En Balance",
          tipo: "Centro de bienestar",
          direccion: "Carolina, Puerto Rico",
          telefono: "(787) 479-1074",
          telefonoInternacional: "+1 787-479-1074",
          web: "https://enbalance.pr",
          maps: "",
          valoracion: 5,
          resenas: 34,
          estadoNegocio: "OPERATIONAL",
          activityTypeId: yogaAct.id,
          activityTypeName: yogaAct.nombre,
          analisisWeb: {
            tieneWeb: true,
            accesible: true,
            esRedSocial: null,
            https: true,
            movil: true,
            chat: null,
            whatsapp: null,
            reservas: null,
            reservaPosible: false,
            correos: [],
            telefonos: [],
            redes: {},
            titulo: "En Balance",
            descripcion: "",
            texto: "Clases de yoga y pilates.",
            textoContratacion: "",
            paginasLeidas: [],
          },
          puntuacion: { total: 40, nivel: "media", motivos: [] },
        },
      },
      {
        apiKey: "fake-or",
        model: "anthropic/claude-haiku-4.5",
        fetchImpl: async (_url, init) => {
          capturedBody = String(init?.body ?? "");
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      oportunidad: "alta",
                      motivo_oportunidad: "Sin chat en web.",
                      resumen: "Centro de yoga en Carolina.",
                      resenas: { bueno: ["Excelente atención"], malo: [], quejas_atencion: null },
                      diagnostico: [{ titulo: "Reservas", detalle: "Automatizar clases por WhatsApp." }],
                      mensaje_whatsapp: "Hola equipo de En Balance, os escribo desde ReagrupamientoAI.",
                      correo: { asunto: "Asistente para En Balance", cuerpo: "Hola..." },
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        },
      },
    );

    expect(capturedBody).toContain("reagrupamientoAI@reagrupamientoAI.com");
    expect(capturedBody).toContain("ReagrupamientoAI");
    expect(capturedBody).not.toContain("Soniquete con Arte");
    expect(diag.whatsapp).toContain("ReagrupamientoAI");

    await deleteProspectActivityType(owner.actor, yogaAct.id);
  });
});
