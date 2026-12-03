import { describe, expect, it } from "vitest"
import { matchesSearchQuery, normalizeSearchText } from "./search"

describe("normalizeSearchText", () => {
  it("normaliza mayúsculas, espacios y tildes en español", () => {
    expect(normalizeSearchText("  Diego del Morón  ")).toBe("diego del moron")
    expect(normalizeSearchText("SOLEÁ, Bulerías y Alegrías")).toBe("solea, bulerias y alegrias")
    expect(normalizeSearchText(null)).toBe("")
    expect(normalizeSearchText(undefined)).toBe("")
  })
})

describe("matchesSearchQuery", () => {
  const sampleArtistFields = [
    "Cuadro Flamenco Soniquete de Madrid",
    "cuadro",
    "Cuadro Flamenco Completo",
    "Madrid",
    "Diego del Morón",
    ["Soleá", "Bulerías", "Alegrías", "Seguiriya"],
  ]

  it("devuelve true si la búsqueda está vacía", () => {
    expect(matchesSearchQuery("", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("   ", sampleArtistFields)).toBe(true)
  })

  it("soporta búsquedas parciales", () => {
    expect(matchesSearchQuery("dieg", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("soniq", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("buler", sampleArtistFields)).toBe(true)
  })

  it("no es case sensitive", () => {
    expect(matchesSearchQuery("DIEGO", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("mAdRiD", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("CUADRO FLAMENCO", sampleArtistFields)).toBe(true)
  })

  it("ignora tildes y diacríticos", () => {
    expect(matchesSearchQuery("moron", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("MORÓN", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("solea", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("alegrias", sampleArtistFields)).toBe(true)
  })

  it("soporta múltiples términos parciales en cualquier orden", () => {
    expect(matchesSearchQuery("diego madrid", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("solea moron", sampleArtistFields)).toBe(true)
    expect(matchesSearchQuery("diego sevilla", sampleArtistFields)).toBe(false)
  })
})
