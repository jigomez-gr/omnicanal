/**
 * Utilidades de búsqueda para los listados de Promoción Artística.
 * Soporta búsquedas parciales, insensibles a mayúsculas/minúsculas y sin distinción de tildes.
 */

/**
 * Normaliza un texto para comparación de búsqueda:
 * elimina diacríticos/tildes, convierte a minúsculas y recorta espacios.
 */
export function normalizeSearchText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ""
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-ES")
    .trim()
}

export type SearchField = string | number | readonly string[] | null | undefined

/**
 * Comprueba si todos los términos de `query` aparecen como coincidencia parcial
 * (case-insensitive y sin tildes) en al menos el conjunto de `fields` del registro.
 */
export function matchesSearchQuery(query: string, fields: readonly SearchField[]): boolean {
  const normalizedQuery = normalizeSearchText(query)
  if (!normalizedQuery) return true

  const terms = normalizedQuery.split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true

  const haystack = fields
    .flatMap((field) => (Array.isArray(field) ? field : [field]))
    .map((part) => normalizeSearchText(part as string | number | null | undefined))
    .filter(Boolean)
    .join(" ")

  if (!haystack) return false

  return terms.every((term) => haystack.includes(term))
}
