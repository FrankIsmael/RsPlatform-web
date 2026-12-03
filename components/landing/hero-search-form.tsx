'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useCorridors } from '@/lib/hooks/assets'
import { filterAppliesTo } from '@/lib/asset-attributes'
import { TYPE_PARAMS, corridorControl } from '@/lib/utils/search-filters'

const OPERATIONS = [
  { value: 'renta', label: 'Renta' },
  { value: 'compra', label: 'Compra' },
]

const TYPES = [
  { value: 'industrial', label: 'Nave o bodega' },
  { value: 'comercial', label: 'Local comercial' },
  { value: 'terreno', label: 'Terreno' },
  { value: 'oficina', label: 'Oficina' },
]

const ICONS: Record<string, string> = {
  industrial: 'M3 21V9l6 3V9l6 3V5h3v16H3Z',
  comercial: 'M4 10h16l-1-5H5l-1 5Zm1 0v10h14V10M10 20v-5h4v5',
  terreno: 'M3 20 9 8l4 7 3-4 5 9H3Z',
  oficina: 'M6 21V3h12v18M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2',
}

const tile =
  'relative flex cursor-pointer select-none flex-col items-start gap-3 rounded-lg border border-ink/15 bg-paper p-3.5 text-sm font-medium text-ink transition-colors hover:border-forest/50 has-checked:border-forest has-checked:bg-forest/[0.07] has-checked:ring-1 has-checked:ring-forest has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-forest'

const segment =
  'flex cursor-pointer select-none items-center justify-center rounded-full px-4 py-2 text-sm font-medium text-slate transition-colors hover:text-ink has-checked:bg-paper has-checked:text-forest has-checked:shadow-[0_1px_3px_rgba(36,51,43,0.25)] has-focus-visible:outline-2 has-focus-visible:outline-forest'

const field =
  'block h-11 w-full rounded-md border-0 border-b-2 border-ink/20 bg-ink/[0.04] pr-3 pl-10 text-base sm:text-sm text-ink placeholder:text-slate/80 focus:border-forest focus:bg-paper focus:outline-none focus-visible:outline-2 focus-visible:outline-forest'

export default function HeroSearchForm() {
  const [type, setType] = useState(TYPES[0].value)
  const { data: corridors = [], isLoading: loadingCorridors } = useCorridors()
  const showCorridor = filterAppliesTo('corridor', TYPE_PARAMS[type])

  return (
    <form action="/buscar" method="get" className="mt-9 rounded-xl bg-paper p-4 sm:p-5 shadow-[0_1px_0_rgba(36,51,43,0.08),0_12px_32px_-18px_rgba(36,51,43,0.35)] border border-ink/10">
            <fieldset>
              <legend className="text-sm font-medium text-ink">¿Qué tipo de propiedad necesitas?</legend>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {TYPES.map((t) => (
                  <label key={t.value} className={tile}>
                    <input type="radio" name="tipo" value={t.value} checked={type === t.value} onChange={() => setType(t.value)} className="peer sr-only" />
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-none stroke-forest stroke-[1.6]" strokeLinejoin="round" strokeLinecap="round">
                      <path d={ICONS[t.value]} />
                    </svg>
                    {t.label}
                    <span aria-hidden="true" className="absolute top-2.5 right-2.5 size-4 rounded-full border border-ink/25 bg-paper peer-checked:border-forest peer-checked:bg-forest peer-checked:shadow-[inset_0_0_0_3px_var(--color-paper)]" />
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-5 grid gap-3 sm:grid-cols-[auto_1fr_8.5rem] sm:items-center">
              <fieldset>
                <legend className="sr-only">Operación</legend>
                <div className="grid grid-cols-2 gap-1 rounded-full bg-ink/[0.07] p-1 sm:w-52">
                  {OPERATIONS.map((o, i) => (
                    <label key={o.value} className={segment}>
                      <input type="radio" name="operacion" value={o.value} defaultChecked={i === 0} className="sr-only" />
                      {o.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="block">
                <span className="sr-only">Ubicación</span>
                <span className="relative block">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 fill-none stroke-slate stroke-[1.6]" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11Z" />
                    <circle cx="12" cy="10" r="2" />
                  </svg>
                  <input type="text" name="ubicacion" placeholder="Ciudad o dirección" autoComplete="off" className={field} />
                </span>
              </label>

              <label className="block">
                <span className="sr-only">Superficie mínima en metros cuadrados</span>
                <span className="relative block">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 fill-none stroke-slate stroke-[1.6]" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16v16H4zM4 9h4M4 14h4M9 4v4M14 4v4" />
                  </svg>
                  <input type="number" name="m2" min={0} inputMode="numeric" placeholder="m² mínimo" className={field} />
                </span>
              </label>
            </div>


            {showCorridor && (
              <label className="mt-3 block">
                <span className="sr-only">Corredor</span>
                <span className="relative block">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 fill-none stroke-slate stroke-[1.6]" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 18c4-1 4-12 8-12s4 11 8 12" />
                  </svg>
                  {loadingCorridors || corridorControl(corridors) === 'select' ? (
                    <>
                      <select name="corredor" defaultValue="" disabled={loadingCorridors} className={`${field} appearance-none disabled:cursor-not-allowed disabled:text-slate`}>
                        <option value="">{loadingCorridors ? 'Cargando zonas…' : 'Todos'}</option>
                        {corridors.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 fill-none stroke-slate stroke-2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </>
                  ) : (
                    <input type="text" name="corredor" placeholder="Escribe la zona, ej. Apodaca" autoComplete="off" className={field} />
                  )}
                </span>
              </label>
            )}

            <div className="mt-6 flex flex-col gap-3 border-t border-ink/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                className="rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep transition-colors"
              >
                Buscar propiedades
              </button>
              <Link
                href="#requerimiento"
                className="text-sm font-medium text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest"
              >
                ¿No sabes qué filtros usar? Describe lo que necesitas
              </Link>
            </div>
          </form>
  )
}
