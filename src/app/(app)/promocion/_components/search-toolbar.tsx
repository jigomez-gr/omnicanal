"use client"

import { Search, X } from "lucide-react"
import { useRef, type ReactNode } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface SearchToolbarProps {
  value: string
  onChange: (value: string) => void
  onSearch?: (value: string) => void
  onClear?: () => void
  canClear?: boolean
  placeholder: string
  countLabel: string
  ariaLabel?: string
  actionSlot?: ReactNode
}

/**
 * Barra de búsqueda limpia y ordenada para los listados de Promoción Artística.
 * Permite buscar al escribir o al pulsar "Buscar" (o Enter), limpiar con "Limpiar"
 * y alojar una acción principal (como "+ Nuevo ...") alineada a la derecha.
 */
export function SearchToolbar({
  value,
  onChange,
  onSearch,
  onClear,
  canClear,
  placeholder,
  countLabel,
  ariaLabel,
  actionSlot,
}: SearchToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const isClearEnabled = canClear ?? value.length > 0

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
    if (onClear) {
      onClear()
    } else if (onSearch) {
      onSearch("")
    }
    inputRef.current?.focus()
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3.5 shadow-xs">
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label={ariaLabel ?? placeholder}
        className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-stone-400" />
          <Input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={ariaLabel ?? placeholder}
            className="pl-9 text-sm"
          />
        </div>

        <Button
          type="submit"
          size="sm"
          className="bg-amber-800 text-white hover:bg-amber-900"
        >
          <Search className="size-3.5" />
          Buscar
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!isClearEnabled}
          onClick={handleClear}
        >
          <X className="size-3.5" />
          Limpiar
        </Button>

        <Badge variant="secondary" className="ml-auto sm:ml-0">
          {countLabel}
        </Badge>
      </form>

      {actionSlot && <div className="flex items-center gap-2">{actionSlot}</div>}
    </div>
  )
}
