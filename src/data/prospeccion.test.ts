import { beforeAll, describe, expect, it } from "vitest";
import { markReviewComplaints, scoreProspect } from "@/lib/prospeccion/scoring";
import { AuthError } from "@/server/errors";
import { analyzeProspectWebsite } from "@/server/prospeccion/web";
import { createBusiness, createUser, type TestUser } from "@/test/factories";
import {
  inspectProspectDetail,
  saveProspectToCrm,
  searchProspectsArtists,
  searchProspectsEntities,
  searchProspectsPlaces,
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
});
