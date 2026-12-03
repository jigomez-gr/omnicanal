"use client"

import { Search, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface SearchToolbarProps {
  value: string
  onChange: (value: string) => void
  onSearch?: (value: string) => void
  placeholder: string
  countLabel: string
  ariaLabel?: string
}

/**
 * Barra de búsqueda reutilizable para los listados de Promoción Artística.
 * Filtra al escribir y además incluye botón explícito "Buscar" (soporta Enter) y botón "Limpiar".
 */
export function SearchToolbar({
  value,
  onChange,
  onSearch,
  placeholder,
  countLabel,
  ariaLabel,
}: SearchToolbarProps) {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (onSearch) {
      onSearch(value)
    } else {
      onChange(value)
    }
  }

  function handleClear() {
    onChange("")
    if (onSearch) {
      onSearch("")
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label={ariaLabel ?? placeholder}
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-3.5"
    >
      <div className="relative flex-1 min-w-[220px]">
        <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-stone-400" />
        <Input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel ?? placeholder}
          className="pl-9 pr-8 text-sm"
        />
        {value.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            title="Limpiar búsqueda"
            aria-label="Limpiar búsqueda"
            className="absolute right-2.5 top-2.5 rounded p-0.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="submit"
          size="sm"
          className="bg-amber-800 text-white hover:bg-amber-900"
        >
          <Search className="size-3.5" />
          Buscar
        </Button>
        {value.trim().length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleClear}
          >
            <X className="size-3.5" />
            Limpiar
          </Button>
        )}
        <Badge variant="secondary">{countLabel}</Badge>
      </div>
    </form>
  )
}
