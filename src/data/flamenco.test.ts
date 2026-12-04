import { createHmac } from "node:crypto"
import { beforeAll, describe, expect, it } from "vitest"
import {
  FLAMENCO_MEDIA_PIECES,
  resolveEffectiveCanDiscussMoney,
  resolveEffectiveCommissionPercent,
} from "@/lib/flamenco/catalog"
import { verifyStripeWebhookSignature } from "@/lib/stripe/client"
import {
  generateZadarmaAuthHeader,
  sanitizeZadarmaSmsMessage,
} from "@/lib/zadarma/client"
import { AuthError } from "@/server/errors"
import { createBusiness, createUser, type TestUser } from "@/test/factories"
import {
  configureHostingerDomainEmail,
  confirmEventProvisionalBooking,
  connectZadarmaSipTrunkAction,
  createArtistDigitalService,
  createArtistMonthFeature,
  createArtistWebMediaDetail,
  createEventProvisionalBooking,
  createFlamencoArtist,
  createFlamencoConcert,
  createFlamencoContract,
  createFlamencoMediaAsset,
  createFlamencoRepresentative,
  createFlamencoVenue,
  createVenueContact,
  deleteArtistMonthFeature,
  deleteArtistWebMediaDetail,
  deleteFlamencoRepresentative,
  deleteVenueContact,
  evaluateEventMinAttendeesCancellation,
  getCalcomConfig,
  getFlamencoHubSnapshot,
  getPaymentsDashboard,
  getVapiAndCallsDashboard,
  notifyProvisionalBookingsToConfirm,
  scrapeWebEntityForFlamenco,
  sendZadarmaEchoTestCallAction,
  sendZadarmaSmsFromDashboard,
  simulateAndScheduleConcertOffer,
  syncCallsFromVapi,
  syncFlamencoToolsAction,
  toggleCallReview,
  updateArtistMonthFeature,
  updateArtistWebMediaDetail,
  updateCalcomConfig,
  updateFlamencoRepresentative,
  updatePaymentConfig,
  updateVapiAndZadarmaConfig,
  updateVenueContact,
} from "./flamenco"

let owner: TestUser
let viewer: TestUser
let agent: TestUser

beforeAll(async () => {
  await createBusiness()
  owner = await createUser("owner")
  viewer = await createUser("viewer")
  agent = await createUser("agent")
})

describe("Agencia de Promoción Flamenca, Cal.com, Stripe y VAPI/Zadarma", () => {
  it("[FLA-01] [FLA-02] crea intérprete con biografía, estilos, grupo, guitarrista y las 12 salidas multimedia (.mp4, portadas, miniatura y flyers)", async () => {
    const artist = await createFlamencoArtist(owner.actor, {
      artisticName: "Estrella de Triana",
      legalName: "Estrella Jiménez",
      discipline: "cante",
      biography: "Especialista en cantes a compás y recital clásico.",
      styles: ["Soleá", "Bulerías", "Tangos"],
      bringsGroup: true,
      groupFormation: "Cante, guitarra titular, 2 palmeros y baile",
      leadGuitarist: "Diego del Morón",
      alternateGuitarists: ["Paco Heredia"],
      baseCacheEur: 2500,
      minCacheEur: 1800,
      city: "Sevilla",
      email: "estrella@soniqueteflamenco.com",
      phone: "+34699112233",
      generateStandardMediaPack: true,
    })

    expect(artist.artisticName).toBe("Estrella de Triana")
    expect(artist.leadGuitarist).toBe("Diego del Morón")
    expect(artist.bringsGroup).toBe(true)

    const snapshot = await getFlamencoHubSnapshot(viewer.actor)
    const mediaForArtist = snapshot.mediaAssets.filter((m) => m.artistId === artist.id)
    expect(mediaForArtist.length).toBe(FLAMENCO_MEDIA_PIECES.length)
    expect(mediaForArtist.some((m) => m.pieceCode === "1_completo_horizontal")).toBe(true)
    expect(mediaForArtist.some((m) => m.pieceCode === "7_reel_instagram")).toBe(true)
    expect(mediaForArtist.some((m) => m.pieceCode === "6_vertical_whatsapp")).toBe(true)
  })

  it("[FLA-04] [FLA-05] [FLA-06] crea sala, concierto con Cal.com, contrato con Stripe y simula oferta generando campaña en Envíos", async () => {
    const artist = await createFlamencoArtist(owner.actor, {
      artisticName: "Curro del Albaicín",
      discipline: "toque",
      leadGuitarist: "Curro del Albaicín",
      baseCacheEur: 1900,
      generateStandardMediaPack: true,
    })

    const venue = await createFlamencoVenue(owner.actor, {
      name: "Ateneo Flamenco de Cámara",
      kind: "ateneo",
      city: "Madrid",
      capacity: 250,
      typicalBudgetEur: 2400,
      programmerName: "Lucía Prado",
      email: "programacion@ateneoflamenco-test.es",
      phone: "+34910112233",
    })

    const concert = await createFlamencoConcert(owner.actor, {
      title: "Recital de Guitarra Flamenca en el Ateneo",
      artistId: artist.id,
      venueId: venue.id,
      startsAtIso: new Date(Date.now() + 7 * 86400_000).toISOString(),
      agreedCacheEur: 2100,
      guitaristName: "Curro del Albaicín",
      createCalcomMeeting: true,
      generateStandardMediaPack: true,
    })

    expect(concert.calcomMeetingUrl).toContain("https://app.cal.com/video/")

    const contract = await createFlamencoContract(owner.actor, {
      code: "CNT-TEST-101",
      concertId: concert.id,
      artistId: artist.id,
      venueId: venue.id,
      totalAmountEur: 2100,
      advancePercent: 50,
      agencyCommissionPercent: 15,
    })

    expect(contract.stripePaymentLinkUrl).toBeTruthy()

    const offerRes = await simulateAndScheduleConcertOffer(owner.actor, {
      title: "Oferta Gira Ateneos · Curro del Albaicín",
      artistId: artist.id,
      venueId: venue.id,
      concertId: concert.id,
      targetVenueKind: "ateneo",
      proposedDateText: "Viernes 20 de Noviembre · 20:30 h",
      proposedCacheEur: 2100,
      includesGroup: true,
      guitaristName: "Curro del Albaicín",
      channels: ["whatsapp", "telegram", "email"],
      createCampaignInEnvios: true,
    })

    expect(offerRes.campaignId).toBeTruthy()
    expect(offerRes.offer.status).toBe("pasada_a_envios")
    expect(offerRes.offer.whatsappPreview).toContain("Curro del Albaicín")
  })

  it("[FLA-07] [FLA-08] [FLA-09] capta salas y artistas desde su URL web y crea pack de servicios digitales", async () => {
    const scrapedVenue = await scrapeWebEntityForFlamenco(owner.actor, {
      targetType: "venue",
      websiteUrl: "https://tablao-las-carboneras-demo.es",
      fallbackCity: "Madrid",
      venueKind: "tablao",
    })
    expect(scrapedVenue.targetType).toBe("venue")
    expect(scrapedVenue.contactId).toBeTruthy()

    const scrapedArtist = await scrapeWebEntityForFlamenco(owner.actor, {
      targetType: "artist",
      websiteUrl: "https://bailaora-macarena-demo.com",
      fallbackCity: "Sevilla",
      artistDiscipline: "baile",
    })
    expect(scrapedArtist.targetType).toBe("artist")

    const digitalPack = await createArtistDigitalService(owner.actor, {
      artistId: scrapedArtist.entityId,
      packName: "Pack Estrella Flamenca 360º",
      landingDomain: "macarena.soniqueteflamenco.com",
      includesLanding: true,
      includesAiAgent: true,
      includesWhatsappChannel: true,
      includesTelegramBot: true,
      includesInstagramSetup: true,
      includesYoutubeChannel: true,
      includesNineVideosPack: true,
      setupFeeEur: 950,
      monthlyFeeEur: 190,
    })
    expect(digitalPack.telegramBotUsername).toBe("@soniqueteflamencoMadrid")
  })

  it("[CAL-01] [PAG-01] [VAP-01] cifra secretos con APP_ENCRYPTION_KEY y nunca los devuelve en claro", async () => {
    const cal = await updateCalcomConfig(owner.actor, {
      enabled: true,
      apiKey: "cal_live_secret_key_987654",
      baseUrl: "https://api.cal.com/v2",
      defaultEventTypeId: "654321",
      autoSyncBookings: true,
    })
    expect(cal.hasApiKey).toBe(true)
    expect(cal.maskedApiKey).toBe("••••7654")

    const pay = await updatePaymentConfig(owner.actor, {
      stripeEnabled: true,
      publishableKey: "pk_live_123",
      secretKey: "sk_live_super_secret_1122",
      webhookSecret: "whsec_webhook_secret_3344",
      enableCardAndWallets: true,
      enableBizum: true,
      currency: "EUR",
    })
    expect(pay.config.maskedSecretKey).toBe("••••1122")
    expect(pay.config.maskedWebhookSecret).toBe("••••3344")

    const vapi = await updateVapiAndZadarmaConfig(owner.actor, {
      vapiEnabled: true,
      vapiApiKey: "vapi_private_key_5566",
      vapiAssistantId: "asst_flamenco_1",
      zadarmaPhoneNumber: "+34919931525",
      zadarmaSipServer: "sip.zadarma.com",
      voiceProvider: "11labs",
      voiceId: "791d5162-d5eb-40f0-8189-f19db44611d8",
      transcriberProvider: "deepgram",
      transcriberModel: "nova-2",
      transcriberLanguage: "es",
      llmModel: "gpt-4o-mini",
      temperature: "0.3",
      zadarmaSmsKey: "zd_key_7788",
      zadarmaSmsSecret: "zd_secret_9900",
      zadarmaSmsCallerId: "Soniquete",
      autoSendBookingSms: true,
    })
    expect(vapi.config.maskedVapiApiKey).toBe("••••5566")
    expect(vapi.config.maskedZadarmaSmsKey).toBe("••••7788")
    expect(vapi.config.maskedZadarmaSmsSecret).toBe("••••9900")
  })

  it("[VAP-03] verifica firma Zadarma HMAC-SHA1, sanitización de SMS en España y firma Stripe Webhook", async () => {
    const sanitized = sanitizeZadarmaSmsMessage(
      "Hola! Tu reunión está en https://app.cal.com/video/abc y en soniqueteflamenco.com",
    )
    expect(sanitized).not.toContain("https://")
    expect(sanitized).not.toContain(".com")
    expect(sanitized).toContain("nuestra web")

    const { authHeader, queryString } = generateZadarmaAuthHeader({
      methodPath: "/v1/sms/send/",
      queryParams: {
        caller_id: "Soniquete",
        message: "Confirmacion reunion",
        number: "34600112233",
      },
      apiKey: "testKey",
      apiSecret: "testSecret",
    })
    expect(authHeader.startsWith("testKey:")).toBe(true)
    expect(queryString).toContain("caller_id=Soniquete")

    // Prueba de envío de SMS desde el panel (modo simulación sin claves externas)
    await updateVapiAndZadarmaConfig(owner.actor, {
      vapiEnabled: true,
      zadarmaPhoneNumber: "+34919931525",
      zadarmaSipServer: "sip.zadarma.com",
      voiceProvider: "11labs",
      voiceId: "791d5162-d5eb-40f0-8189-f19db44611d8",
      transcriberProvider: "deepgram",
      transcriberModel: "nova-2",
      transcriberLanguage: "es",
      llmModel: "gpt-4o-mini",
      temperature: "0.3",
      zadarmaSmsCallerId: "Soniquete",
      autoSendBookingSms: true,
    })

    const smsRes = await sendZadarmaSmsFromDashboard(owner.actor, {
      toPhone: "611223344",
      message: "Reserva confirmada en https://soniqueteflamenco.com",
    })
    expect(smsRes.log.toPhone).toBe("34611223344")
    expect(smsRes.log.message).not.toContain("https://")

    // Vinculación de SIP Trunk y validación eco en modo simulación
    const sipRes = await connectZadarmaSipTrunkAction(owner.actor, {
      authUsername: "536586",
      authPassword: "sip_test_password",
      gateway: "sip.zadarma.com",
    })
    expect(sipRes.ok).toBe(true)

    const echoRes = await sendZadarmaEchoTestCallAction(owner.actor)
    expect(echoRes.ok).toBe(true)

    const toolsRes = await syncFlamencoToolsAction(owner.actor)
    expect(toolsRes.ok).toBe(true)

    // Verificación de firma de webhook de Stripe
    const rawBody = JSON.stringify({ type: "checkout.session.completed" })
    const ts = Math.floor(Date.now() / 1000)
    const secret = "whsec_test_stripe_secret"
    const sig = createHmac("sha256", secret)
      .update(`${ts}.${rawBody}`, "utf8")
      .digest("hex")

    expect(
      verifyStripeWebhookSignature({
        rawBody,
        signatureHeader: `t=${ts},v1=${sig}`,
        webhookSecret: secret,
      }),
    ).toBe(true)
  })

  it("impide que el rol agent o viewer modifique datos o credenciales", async () => {
    await expect(
      createFlamencoArtist(viewer.actor, { artisticName: "No permitido" }),
    ).rejects.toBeInstanceOf(AuthError)

    await expect(
      updatePaymentConfig(viewer.actor, { stripeEnabled: false, currency: "EUR" }),
    ).rejects.toBeInstanceOf(AuthError)

    await expect(getFlamencoHubSnapshot(agent.actor)).rejects.toBeInstanceOf(AuthError)
    // Pero viewer sí puede consultar los paneles
    expect(await getCalcomConfig(viewer.actor)).toBeDefined()
    expect(await getPaymentsDashboard(viewer.actor)).toBeDefined()
    expect(await getVapiAndCallsDashboard(viewer.actor)).toBeDefined()
  })

  it("[FLA-03] [FLA-06] [FLA-10] vídeos de conciertos en YouTube y formatos abiertos en la ficha del artista, eventos no-concierto (viajes, conferencias, entrevistas), reservas provisionales con fecha/lugar por definir y cancelación automática por mínimo de asistentes", async () => {
    const artist = await createFlamencoArtist(owner.actor, {
      artisticName: "Paco de Lavapiés",
      discipline: "toque",
      leadGuitarist: "Paco de Lavapiés",
      baseCacheEur: 1700,
      generateStandardMediaPack: false,
    })

    // 1. Crear evento tipo viaje_flamenco sin fecha ni lugar aún definidos, con reservas provisionales y mínimo de asistentes
    const viaje = await createFlamencoConcert(owner.actor, {
      title: "Viaje Cultural Flamenco a Jerez y Barrios de Cante con Paco de Lavapiés",
      eventKind: "viaje_flamenco",
      artistId: artist.id,
      venueId: null,
      startsAtIso: null,
      dateAndPlaceTbd: true,
      provisionalBookingsOpen: true,
      autoNotifyToConfirm: true,
      cancelIfBelowMinAttendees: true,
      minAttendees: 20,
      currentAttendees: 0,
      agreedCacheEur: 2800,
      ticketPriceEur: 180,
      guitaristName: "Paco de Lavapiés",
      status: "provisional",
      createCalcomMeeting: false,
      generateStandardMediaPack: false,
    })

    expect(viaje.eventKind).toBe("viaje_flamenco")
    expect(viaje.dateAndPlaceTbd).toBe(true)
    expect(viaje.provisionalBookingsOpen).toBe(true)
    expect(viaje.cancelIfBelowMinAttendees).toBe(true)
    expect(viaje.minAttendees).toBe(20)
    expect(viaje.venueId).toBeNull()

    // 2. Asociar al evento y al artista un vídeo de concierto en YouTube y una pieza multimedia personalizada abierta ("custom_otro")
    const ytMedia = await createFlamencoMediaAsset(owner.actor, {
      artistId: artist.id,
      concertId: viaje.id,
      pieceCode: "1_completo_horizontal",
      sourcePlatform: "youtube",
      title: "Concierto en directo en YouTube · Paco de Lavapiés",
      fileUrl: "https://www.youtube.com/watch?v=2FZZ-JbxFqw",
      durationSeconds: 480,
      releasePhase: "referencia_web",
    })
    expect(ytMedia.sourcePlatform).toBe("youtube")
    expect(ytMedia.youtubeVideoId).toBe("2FZZ-JbxFqw")
    expect(ytMedia.thumbnailUrl).toBe("https://img.youtube.com/vi/2FZZ-JbxFqw/hqdefault.jpg")

    // Comprobar detección automática de YouTube y TikTok desde la URL sin necesidad de indicar plataforma
    const autoYtMedia = await createFlamencoMediaAsset(owner.actor, {
      artistId: artist.id,
      pieceCode: "2_promo_horizontal",
      title: "Vídeo Promocional YouTube Auto",
      fileUrl: "https://youtu.be/2FZZ-JbxFqw",
    })
    expect(autoYtMedia.sourcePlatform).toBe("youtube")
    expect(autoYtMedia.youtubeVideoId).toBe("2FZZ-JbxFqw")

    const tiktokMedia = await createFlamencoMediaAsset(owner.actor, {
      artistId: artist.id,
      pieceCode: "5_vertical_completo",
      sourcePlatform: "tiktok",
      title: "Vídeo en TikTok · Toque Flamenco",
      fileUrl: "https://www.tiktok.com/@soniquete/video/7345678901234567890",
    })
    expect(tiktokMedia.sourcePlatform).toBe("tiktok")

    const customMedia = await createFlamencoMediaAsset(owner.actor, {
      artistId: artist.id,
      concertId: viaje.id,
      pieceCode: "custom_otro",
      customPieceLabel: "Podcast y Entrevista Acústica en Radio Clásica",
      sourcePlatform: "plataforma",
      title: "Entrevista Pública y Toque en Directo",
      fileUrl: "https://cdn.soniqueteflamenco.com/media/paco/entrevista-radio.mp4",
      durationSeconds: 600,
      releasePhase: "permanente",
    })
    expect(customMedia.pieceCode).toBe("custom_otro")
    expect(customMedia.customPieceLabel).toBe("Podcast y Entrevista Acústica en Radio Clásica")

    // 3. Registrar reservas provisionales y comprobar que suman plazas al evento
    const b1 = await createEventProvisionalBooking(owner.actor, {
      concertId: viaje.id,
      attendeeName: "Elena Gómez",
      attendeeEmail: "elena@test-flamenco.es",
      attendeePhone: "+34611223344",
      seats: 5,
      notes: "Pendiente de saber el fin de semana exacto",
    })
    const b2 = await createEventProvisionalBooking(owner.actor, {
      concertId: viaje.id,
      attendeeName: "Peña El Compás",
      attendeeEmail: "pena@test-flamenco.es",
      attendeePhone: "+34655667788",
      seats: 4,
    })
    expect(b1.booking.status).toBe("provisional")
    expect(b2.booking.status).toBe("provisional")
    expect(b2.currentAttendees).toBe(9)

    // 4. Enviar aviso automático para que confirmen su reserva provisional una vez fijada fecha y lugar
    const notifyRes = await notifyProvisionalBookingsToConfirm(owner.actor, {
      concertId: viaje.id,
      confirmedStartsAtIso: new Date(Date.now() + 25 * 86400_000).toISOString(),
    })
    expect(notifyRes.notifiedCount).toBe(2)

    // 5. Confirmar una de las reservas provisionales
    const confirmedBooking = await confirmEventProvisionalBooking(owner.actor, b1.booking.id)
    expect(confirmedBooking.status).toBe("confirmada")
    expect(confirmedBooking.confirmedAt).toBeTruthy()

    // 6. Evaluar la regla "Si no se llega al número de asistentes se cancela" (9 plazas < 20 mínimo -> se cancela)
    const evalRes = await evaluateEventMinAttendeesCancellation(owner.actor, viaje.id)
    expect(evalRes.cancelled).toBe(true)
    expect(evalRes.concert.status).toBe("cancelado")
    expect(evalRes.concert.currentAttendees).toBe(9)
    expect(evalRes.concert.minAttendees).toBe(20)

    // Comprobar que el snapshot devuelve los vídeos de conciertos del artista (YouTube y custom) y las reservas provisionales
    const snapshot = await getFlamencoHubSnapshot(viewer.actor)
    const artistAllVideos = snapshot.mediaAssets.filter(
      (m) => m.artistId === artist.id || m.concertId === viaje.id,
    )
    expect(artistAllVideos.some((m) => m.youtubeVideoId === "2FZZ-JbxFqw")).toBe(true)
    expect(
      artistAllVideos.some(
        (m) =>
          m.pieceCode === "custom_otro" &&
          m.customPieceLabel === "Podcast y Entrevista Acústica en Radio Clásica",
      ),
    ).toBe(true)
    expect(
      snapshot.provisionalBookings.filter((b) => b.concertId === viaje.id).length,
    ).toBe(2)
    expect(snapshot.hostingerMailbox).toMatchObject({
      domain: "soniqueteflamenco.com",
      emailAddress: "soniqueteflamenco@soniqueteflamenco.com",
      imapHost: "imap.hostinger.com",
      imapPort: 993,
      smtpHost: "smtp.hostinger.com",
      smtpPort: 465,
    })

    // 7. Configurar y cifrar la contraseña del buzón Hostinger en base de datos
    const configuredMailbox = await configureHostingerDomainEmail(owner.actor, {
      password: "clave-de-prueba-cifrada-en-bd",
    })
    expect(configuredMailbox.hasSecrets).toBe(true)
    expect(configuredMailbox.status).toBe("connected")

    // 8. VAPI Dashboard con estadísticas KPI, filtros y marcado de consulta/revisión
    const vapiDash = await getVapiAndCallsDashboard(viewer.actor)
    expect(vapiDash.stats).toBeDefined()
    expect(typeof vapiDash.stats.totalCalls).toBe("number")
    expect(typeof vapiDash.stats.needsReviewCount).toBe("number")
    expect(typeof vapiDash.stats.totalDurationSeconds).toBe("number")
    expect(typeof vapiDash.stats.totalCostCents).toBe("number")

    if (vapiDash.calls.length > 0) {
      const firstCall = vapiDash.calls[0]
      const marked = await toggleCallReview(owner.actor, {
        callId: firstCall.id,
        isConsulted: true,
        needsReview: false,
      })
      expect(marked.isConsulted).toBe(true)
      expect(marked.needsReview).toBe(false)

      const reviewReq = await toggleCallReview(owner.actor, {
        callId: firstCall.id,
        needsReview: true,
      })
      expect(reviewReq.needsReview).toBe(true)
    }

    const syncRes = await syncCallsFromVapi(owner.actor)
    expect(syncRes.ok).toBe(true)
  })

  it("[FLA-WEB-01] gestiona relación maestro/detalle de material multimedia web y campos de redes, blob e imagen póster", async () => {
    // 1. Crear intérprete con redes, imagen principal Base64, mimeType y patreal
    const artist = await createFlamencoArtist(owner.actor, {
      artisticName: "Macarena de Jerez",
      discipline: "baile",
      leadGuitarist: "Manuel Parrilla",
      baseCacheEur: 2800,
      minCacheEur: 2200,
      websiteUrl: "https://macarenadejerez.com",
      instagramUrl: "https://instagram.com/macarenajerez",
      facebookUrl: "https://facebook.com/macarenadejerezflamenco",
      telegramUrl: "https://t.me/macarenaflamenco",
      tiktokUrl: "https://tiktok.com/@macarenajerez",
      mimeType: ".mp4",
      patreal: "/media/stream/services/macarena-promo-2026.mp4",
      imagenprincipal: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
      biography: "<p>Bailaora jerezana con <strong>premio nacional</strong> de danza.</p>",
    })

    expect(artist.mimeType).toBe(".mp4")
    expect(artist.patreal).toBe("/media/stream/services/macarena-promo-2026.mp4")
    expect(artist.imagenprincipal).toBe("data:image/jpeg;base64,/9j/4AAQSkZJRg==")
    expect(artist.instagramUrl).toBe("https://instagram.com/macarenajerez")
    expect(artist.tiktokUrl).toBe("https://tiktok.com/@macarenajerez")

    // 2. Crear detalles de material multimedia web (master/detail)
    const detailJpg = await createArtistWebMediaDetail(owner.actor, {
      artistId: artist.id,
      path: "https://cdn.soniqueteflamenco.com/media/macarena-foto-oficial.jpg",
      tipoMime: ".jpg",
      pertenecePack: true,
      textoMostrar: "Retrato escénico alta definición",
      tooltip: "Fotografía con iluminación de tablao para cartelería",
      orden: 1,
      visibleWeb: true,
    })

    expect(detailJpg.artistId).toBe(artist.id)
    expect(detailJpg.tipoMime).toBe(".jpg")
    expect(detailJpg.pertenecePack).toBe(true)
    expect(detailJpg.textoMostrar).toBe("Retrato escénico alta definición")

    const detailMp4 = await createArtistWebMediaDetail(owner.actor, {
      artistId: artist.id,
      path: "/media/stream/services/macarena-bulerias-directo.mp4",
      tipoMime: ".mp4",
      pertenecePack: false,
      textoMostrar: "<p>Solo de bulerías en directo.<br>Grabado en <strong>Teatro Real</strong>.</p>",
      tooltip: "<ul>\n<li>Sonido máster 24bit</li>\n<li>Cámara fija 4K</li>\n</ul>",
      orden: 2,
      visibleWeb: true,
    })
    expect(detailMp4.tipoMime).toBe(".mp4")
    expect(detailMp4.pertenecePack).toBe(false)
    expect(detailMp4.textoMostrar).toContain("<p>Solo de bulerías en directo.")
    expect(detailMp4.tooltip).toContain("<li>Sonido máster 24bit</li>")

    // Crear detalle con URL de YouTube y autodetección de tipo MIME
    const detailYt = await createArtistWebMediaDetail(owner.actor, {
      artistId: artist.id,
      path: "https://www.youtube.com/watch?v=2FZZ-JbxFqw",
      tipoMime: "youtube",
      textoMostrar: "Vídeo Oficial Cuadro Flamenco YouTube",
      visibleWeb: true,
      orden: 3,
    })
    expect(detailYt.tipoMime).toBe("youtube")

    // Crear detalle con autodetección desde la URL (pasando el default .jpg)
    const detailAutoTiktok = await createArtistWebMediaDetail(owner.actor, {
      artistId: artist.id,
      path: "https://www.tiktok.com/@soniquete/video/7345678901234567890",
      tipoMime: ".jpg",
      textoMostrar: "Clip Vertical TikTok",
      visibleWeb: true,
      orden: 4,
    })
    expect(detailAutoTiktok.tipoMime).toBe("tiktok")

    // 3. Comprobar que getFlamencoHubSnapshot devuelve los detalles
    let snapshot = await getFlamencoHubSnapshot(viewer.actor)
    const artistDetails = snapshot.webMediaDetails.filter((d) => d.artistId === artist.id)
    expect(artistDetails.length).toBe(4)
    expect(artistDetails[0].textoMostrar).toBe("Retrato escénico alta definición")
    expect(artistDetails[1].textoMostrar).toContain("<p>Solo de bulerías en directo.")

    expect(snapshot.urls.landingUrl).toBeTruthy()
    expect(snapshot.urls.crmUrl).toBeTruthy()

    // 4. Actualizar un detalle
    const updated = await updateArtistWebMediaDetail(owner.actor, {
      id: detailJpg.id,
      textoMostrar: "Retrato escénico oficial 2026",
      pertenecePack: false,
    })
    expect(updated.textoMostrar).toBe("Retrato escénico oficial 2026")
    expect(updated.pertenecePack).toBe(false)

    // 5. Eliminar un detalle
    await deleteArtistWebMediaDetail(owner.actor, detailMp4.id)

    snapshot = await getFlamencoHubSnapshot(viewer.actor)
    const remainingDetails = snapshot.webMediaDetails.filter((d) => d.artistId === artist.id)
    expect(remainingDetails.length).toBe(3)
    expect(remainingDetails[0].id).toBe(detailJpg.id)

    // 6. Autorización: viewer no puede crear detalles
    await expect(
      createArtistWebMediaDetail(viewer.actor, {
        artistId: artist.id,
        path: "https://cdn.soniqueteflamenco.com/media/test.pdf",
        tipoMime: ".pdf",
        textoMostrar: "Dossier artístico",
      }),
    ).rejects.toThrow(AuthError)
  })

  it("[FLA-REP-01] gestión de artistas representados, acuerdo mutuo (1 a 1) y aviso de auto-representación al dar de baja", async () => {
    // 1. Crear dos artistas
    const artist1 = await createFlamencoArtist(owner.actor, {
      artisticName: "Rocío de Córdoba",
      discipline: "cante",
      baseCacheEur: 2100,
    })
    const artist2 = await createFlamencoArtist(owner.actor, {
      artisticName: "Pepe el Moreno",
      discipline: "toque",
      baseCacheEur: 1600,
    })

    // Al inicio ambos deben ser auto-representados
    expect(artist1.selfRepresented).toBe(true)
    expect(artist1.representativeId).toBeNull()

    // 2. Crear un representante y asignarle a artist1 con acuerdo mutuo
    const repA = await createFlamencoRepresentative(owner.actor, {
      fullName: "Carlos Flamenco Management",
      agencyName: "Andalucía Escénica",
      roleKind: "manager",
      commissionPercent: 15,
      city: "Sevilla",
      representedArtistIds: [artist1.id],
      mutualAgreementConfirmed: true,
    })

    let snapshot = await getFlamencoHubSnapshot(viewer.actor)
    let a1 = snapshot.artists.find((a) => a.id === artist1.id)!
    expect(a1.representativeId).toBe(repA.id)
    expect(a1.representativeAgreed).toBe(true)
    expect(a1.selfRepresented).toBe(false)

    // 3. Crear segundo representante repB y reasignarle a artist1 (1 artista solo puede tener 1 representante)
    const repB = await createFlamencoRepresentative(owner.actor, {
      fullName: "Lucía Agencia Flamenca",
      agencyName: "Compás Global",
      roleKind: "booking_agent",
      commissionPercent: 12,
      city: "Madrid",
      representedArtistIds: [artist1.id, artist2.id],
      mutualAgreementConfirmed: true,
    })

    snapshot = await getFlamencoHubSnapshot(viewer.actor)
    a1 = snapshot.artists.find((a) => a.id === artist1.id)!
    let a2 = snapshot.artists.find((a) => a.id === artist2.id)!
    // artist1 ahora pertenece a repB (el anterior quedó desvinculado)
    expect(a1.representativeId).toBe(repB.id)
    expect(a1.representativeAgreed).toBe(true)
    expect(a2.representativeId).toBe(repB.id)

    // Los artistas que tenía repA ahora son 0
    const repAArtists = snapshot.artists.filter((a) => a.representativeId === repA.id)
    expect(repAArtists.length).toBe(0)

    // 4. Modificar repB: desvincular a artist2 para que pase a representarse a sí mismo
    await updateFlamencoRepresentative(owner.actor, {
      id: repB.id,
      fullName: repB.fullName,
      roleKind: repB.roleKind,
      commissionPercent: repB.commissionPercent,
      city: repB.city,
      representedArtistIds: [artist1.id], // se excluye a artist2
      mutualAgreementConfirmed: true,
    })

    snapshot = await getFlamencoHubSnapshot(viewer.actor)
    a2 = snapshot.artists.find((a) => a.id === artist2.id)!
    expect(a2.representativeId).toBeNull()
    expect(a2.selfRepresented).toBe(true)
    expect(a2.representationNoticeSentAt).toBeTruthy()

    // 5. Dar de baja repB: debe avisar a artist1, nombrarle que se representa a sí mismo y registrar la confirmación
    const deleteRes = await deleteFlamencoRepresentative(owner.actor, repB.id)
    expect(deleteRes.deleted.id).toBe(repB.id)
    expect(deleteRes.notifiedArtists.length).toBe(1)
    expect(deleteRes.notifiedArtists[0].artisticName).toBe("Rocío de Córdoba")
    expect(deleteRes.notifiedArtists[0].notice).toContain("auto-representación")

    snapshot = await getFlamencoHubSnapshot(viewer.actor)
    a1 = snapshot.artists.find((a) => a.id === artist1.id)!
    expect(a1.representativeId).toBeNull()
    expect(a1.selfRepresented).toBe(true)
    expect(a1.representationNoticeSentAt).toBeTruthy()
  })

  it("[FLA-MES-01] gestiona la relación master/detail de Artista del Mes (año, mes, urllandingartistames)", async () => {
    const artist = await createFlamencoArtist(owner.actor, {
      artisticName: "Diego del Morón",
      discipline: "toque",
      baseCacheEur: 1800,
    })

    const created = await createArtistMonthFeature(owner.actor, {
      artistId: artist.id,
      year: "2026",
      month: "5",
      urllandingartistames: "https://soniqueteflamenco.com/artista-del-mes/2026-05-diego-moron",
      textolandingartistames: "Especial Mayo Diego del Morón",
      urllandingartistames2: "https://soniqueteflamenco.com/artista-del-mes/2026-05-diego-moron-2",
      textolandingartistames2: "Galería de fotos Mayo",
      urllandingartistames3: "https://soniqueteflamenco.com/artista-del-mes/2026-05-diego-moron-3",
      textolandingartistames3: "Reservar recital Mayo",
    })
    expect(created.year).toBe("2026")
    expect(created.month).toBe("05")
    expect(created.textolandingartistames).toBe("Especial Mayo Diego del Morón")
    expect(created.textolandingartistames2).toBe("Galería de fotos Mayo")
    expect(created.textolandingartistames3).toBe("Reservar recital Mayo")
    expect(created.urllandingartistames).toBe(
      "https://soniqueteflamenco.com/artista-del-mes/2026-05-diego-moron",
    )
    expect(created.urllandingartistames2).toBe(
      "https://soniqueteflamenco.com/artista-del-mes/2026-05-diego-moron-2",
    )
    expect(created.urllandingartistames3).toBe(
      "https://soniqueteflamenco.com/artista-del-mes/2026-05-diego-moron-3",
    )

    let snapshot = await getFlamencoHubSnapshot(viewer.actor)
    const artistFeatures = snapshot.artistMonthFeatures.filter((f) => f.artistId === artist.id)
    expect(artistFeatures.length).toBe(1)

    const updated = await updateArtistMonthFeature(owner.actor, {
      id: created.id,
      month: "06",
      urllandingartistames: "https://soniqueteflamenco.com/artista-del-mes/2026-06-diego-moron",
      urllandingartistames2: "https://soniqueteflamenco.com/artista-del-mes/2026-06-diego-moron-2",
      urllandingartistames3: "https://soniqueteflamenco.com/artista-del-mes/2026-06-diego-moron-3",
    })
    expect(updated.month).toBe("06")
    expect(updated.urllandingartistames).toBe(
      "https://soniqueteflamenco.com/artista-del-mes/2026-06-diego-moron",
    )
    expect(updated.urllandingartistames2).toBe(
      "https://soniqueteflamenco.com/artista-del-mes/2026-06-diego-moron-2",
    )
    expect(updated.urllandingartistames3).toBe(
      "https://soniqueteflamenco.com/artista-del-mes/2026-06-diego-moron-3",
    )

    await deleteArtistMonthFeature(owner.actor, created.id)
    snapshot = await getFlamencoHubSnapshot(viewer.actor)
    expect(snapshot.artistMonthFeatures.filter((f) => f.artistId === artist.id).length).toBe(0)
  })

  it("[FLA-REP-02] resuelve comisión y permiso de hablar dinero por artista en master/detail de representantes", async () => {
    // Reglas de precedencia puras
    expect(resolveEffectiveCommissionPercent(15, 0)).toBe(15)
    expect(resolveEffectiveCommissionPercent(15, null)).toBe(15)
    expect(resolveEffectiveCommissionPercent(15, 22)).toBe(22)

    expect(resolveEffectiveCanDiscussMoney(false, null)).toBe(false)
    expect(resolveEffectiveCanDiscussMoney(true, null)).toBe(true)
    expect(resolveEffectiveCanDiscussMoney(false, true)).toBe(true)
    expect(resolveEffectiveCanDiscussMoney(true, false)).toBe(false)

    const artistA = await createFlamencoArtist(owner.actor, {
      artisticName: "Artista Comisión Propia",
      discipline: "cante",
      baseCacheEur: 2000,
      countryCode: "FR",
      city: "París",
      streetAddress: "Rue de Rivoli, 10",
      postalCode: "75001",
    })
    expect(artistA.countryCode).toBe("FR")
    expect(artistA.countryName).toBe("Francia")
    expect(artistA.city).toBe("París")
    expect(artistA.streetAddress).toBe("Rue de Rivoli, 10")
    expect(artistA.postalCode).toBe("75001")
    const artistB = await createFlamencoArtist(owner.actor, {
      artisticName: "Artista Comisión Global",
      discipline: "baile",
      baseCacheEur: 2200,
    })

    const rep = await createFlamencoRepresentative(owner.actor, {
      fullName: "Rep Master Detail",
      commissionPercent: 15,
      canDiscussMoneyDirectly: false,
      countryCode: "ES",
      city: "Sevilla",
      streetAddress: "Av. de la Constitución, 15",
      postalCode: "41004",
      representedArtistIds: [artistA.id, artistB.id],
      artistAssignments: [
        {
          artistId: artistA.id,
          commissionPercent: 20,
          canDiscussMoneyDirectly: true,
          mutualAgreementConfirmed: true,
        },
        {
          artistId: artistB.id,
          commissionPercent: 0,
          canDiscussMoneyDirectly: null,
          mutualAgreementConfirmed: false,
        },
      ],
      mutualAgreementConfirmed: true,
    })

    expect(rep.canDiscussMoneyDirectly).toBe(false)
    expect(rep.countryCode).toBe("ES")
    expect(rep.countryName).toBe("España")
    expect(rep.city).toBe("Sevilla")
    expect(rep.streetAddress).toBe("Av. de la Constitución, 15")
    expect(rep.postalCode).toBe("41004")

    const snapshot = await getFlamencoHubSnapshot(viewer.actor)
    const detailA = snapshot.representativeArtists.find(
      (ra) => ra.representativeId === rep.id && ra.artistId === artistA.id,
    )!
    const detailB = snapshot.representativeArtists.find(
      (ra) => ra.representativeId === rep.id && ra.artistId === artistB.id,
    )!

    expect(resolveEffectiveCommissionPercent(rep.commissionPercent, detailA.commissionPercent)).toBe(20)
    expect(resolveEffectiveCanDiscussMoney(rep.canDiscussMoneyDirectly, detailA.canDiscussMoneyDirectly)).toBe(true)
    expect(detailA.mutualAgreementConfirmed).toBe(true)

    expect(resolveEffectiveCommissionPercent(rep.commissionPercent, detailB.commissionPercent)).toBe(15)
    expect(resolveEffectiveCanDiscussMoney(rep.canDiscussMoneyDirectly, detailB.canDiscussMoneyDirectly)).toBe(false)
    expect(detailB.mutualAgreementConfirmed).toBe(false)
  })

  it("[FLA-SAL-01] gestiona dirección con país en salas y master/detail contactossalas", async () => {
    const venue = await createFlamencoVenue(owner.actor, {
      name: "Tablao Cardamomo",
      kind: "tablao",
      countryCode: "ES",
      city: "Madrid",
      streetAddress: "Calle de Echegaray, 15",
      postalCode: "28014",
      contacts: [
        {
          cargo: "Director Artístico",
          nombreApellidos: "Carlos Méndez",
          movil: "+34 611 222 333",
          email: "carlos@cardamomo.es",
          textoLibre: "Atiende mañanas",
        },
      ],
    })

    expect(venue.countryCode).toBe("ES")
    expect(venue.countryName).toBe("España")
    expect(venue.streetAddress).toBe("Calle de Echegaray, 15")
    expect(venue.postalCode).toBe("28014")

    let snapshot = await getFlamencoHubSnapshot(viewer.actor)
    let contacts = snapshot.venueContacts.filter((c) => c.venueId === venue.id)
    expect(contacts.length).toBe(1)
    expect(contacts[0].cargo).toBe("Director Artístico")
    expect(contacts[0].nombreApellidos).toBe("Carlos Méndez")
    expect(contacts[0].textoLibre).toBe("Atiende mañanas")

    const extra = await createVenueContact(owner.actor, {
      venueId: venue.id,
      cargo: "Producción",
      nombreApellidos: "Ana Ruiz",
      movil: "+34 699 888 777",
      email: "ana@cardamomo.es",
      textoLibre: "Contacto técnico sonido",
    })
    expect(extra.nombreApellidos).toBe("Ana Ruiz")

    const updatedExtra = await updateVenueContact(owner.actor, {
      id: extra.id,
      cargo: "Jefa de Producción",
    })
    expect(updatedExtra.cargo).toBe("Jefa de Producción")

    await deleteVenueContact(owner.actor, extra.id)
    snapshot = await getFlamencoHubSnapshot(viewer.actor)
    contacts = snapshot.venueContacts.filter((c) => c.venueId === venue.id)
    expect(contacts.length).toBe(1)
  })
})
