'use client'

import { memo, useCallback, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useAssets, useCorridors, useSources } from '@/lib/hooks/assets'
import { track } from '@/lib/analytics'
import { saveResultsUrl } from '@/lib/utils/results-url'
import type { Asset, AssetType, Source } from '@/lib/api/types'
import { filterAppliesTo } from '@/lib/asset-attributes'
import {
  SORT_LABELS, TYPE_LABELS, TYPE_PARAMS, buildChips, changeType, normalizeForType, removeFilter, requirementLink, searchStatus, sortAssets, toAssetFilters, toQueryString,
  type FilterKey, type SearchState, type SortKey,
  corridorControl,
} from '@/lib/utils/search-filters'
import { filterSchema, type FilterValues } from '@/lib/utils/forms'
import { zodResolver } from '@/lib/utils/zod-resolver'
import PropertyCard from './property-card'
import { Field, Select, controlClass, primaryButtonClass } from '@/components/ui/control'
import SaveSearchButton from './save-search-button'

const NO_SOURCES: Source[] = []
const NO_CORRIDORS: string[] = []
const MemoPropertyCard = memo(PropertyCard)

function Skeleton() {
  return (
    <ul className="space-y-3" aria-label="Cargando propiedades" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-52 animate-pulse rounded-xl border border-ink/10 bg-paper" />
      ))}
    </ul>
  )
}

const ZoneMap = memo(function ZoneMap({ assets }: { assets: Asset[] | undefined }) {
  const zones = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of assets ?? []) counts.set(a.zone, (counts.get(a.zone) ?? 0) + 1)
    return [...counts.entries()]
  }, [assets])
  return (
    <section aria-labelledby="mapa-titulo" className="rounded-xl border border-ink/15 bg-sand/30 p-4">
      <h2 id="mapa-titulo" className="text-sm font-semibold text-ink">Mapa de zonas</h2>
      <p className="mt-1 text-sm text-slate">Vista esquemática, no es un mapa interactivo.</p>
      {zones.length === 0 ? (
        <p className="mt-3 text-sm text-slate">Sin zonas para mostrar.</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {zones.map(([zone, count]) => (
            <li key={zone} className="rounded-full border border-forest/40 bg-paper px-3 py-1 text-sm text-ink">
              {zone} · {count}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
})

interface FilterFormProps {
  state: SearchState
  corridors: string[]
  loadingCorridors: boolean
  onNavigate: (state: SearchState) => void
}

function FilterForm({ state, corridors, loadingCorridors, onNavigate }: FilterFormProps) {
  const { register, handleSubmit, formState: { errors } } = useForm<FilterValues>({
    resolver: zodResolver(filterSchema),
    defaultValues: formDefaults(state),
  })

  const onSubmit = handleSubmit((v) => {
    const next: SearchState = { ...state }
    delete next.zone
    delete next.corridor
    delete next.minAreaM2
    delete next.maxAreaM2
    if (v.zone) next.zone = v.zone
    if (v.corridor) next.corridor = v.corridor
    if (v.minAreaM2 !== '') next.minAreaM2 = Number(v.minAreaM2)
    if (v.maxAreaM2 !== '') next.maxAreaM2 = Number(v.maxAreaM2)
    onNavigate(next)
  })

  const typeValue = state.type ? (Object.keys(TYPE_PARAMS).find((k) => TYPE_PARAMS[k] === state.type) ?? '') : ''
  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 grid items-start gap-x-3 gap-y-4 rounded-xl border border-ink/10 bg-paper p-4 shadow-[0_12px_32px_-22px_rgba(36,51,43,0.35)] sm:grid-cols-2 lg:grid-cols-[1fr_1.5fr_1fr_7rem_7rem_auto]">
      <Field label="Tipo">
        <Select value={typeValue} onChange={(e) => onNavigate(changeType(state, TYPE_PARAMS[e.target.value] as AssetType | undefined))}>
          <option value="">Todos</option>
          {Object.entries(TYPE_PARAMS).map(([param, type]) => <option key={param} value={param}>{TYPE_LABELS[type]}</option>)}
        </Select>
      </Field>
      <Field label="Ciudad o dirección">
        <input {...register('zone')} autoComplete="off" placeholder="Ej. Apodaca, Estado de México" className={controlClass} />
      </Field>
      {filterAppliesTo('corridor', state.type) && (
        <Field label="Corredor">
          {loadingCorridors ? (
            <Select key="loading" {...register('corridor')} disabled>
              <option value="">Cargando zonas…</option>
            </Select>
          ) : corridorControl(corridors, state.corridor) === 'select' ? (
            <Select key="options" {...register('corridor')}>
              <option value="">Todos</option>
              {corridors.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          ) : (
            <input key="free-text" {...register('corridor')} placeholder="Escribe la zona, ej. Apodaca" className={controlClass} />
          )}
        </Field>
      )}
      <Field label="m² mínimo" error={errors.minAreaM2?.message}>
        <input {...register('minAreaM2')} inputMode="numeric" aria-invalid={!!errors.minAreaM2} className={controlClass} />
      </Field>
      <Field label="m² máximo" error={errors.maxAreaM2?.message}>
        <input {...register('maxAreaM2')} inputMode="numeric" aria-invalid={!!errors.maxAreaM2} className={controlClass} />
      </Field>
      <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
        <span aria-hidden="true" className="hidden text-sm lg:block">&nbsp;</span>
        <button type="submit" className={primaryButtonClass}>Filtrar</button>
      </div>
    </form>
  )
}

export default function SearchView({ initial: requested, orden }: { initial: SearchState; orden: SortKey }) {
  const router = useRouter()
  // Un filtro de otro tipo en la URL no se aplica: se avisa en lugar de dejar la búsqueda vacía.
  const { state: initial, dropped } = useMemo(() => normalizeForType(requested), [requested])
  const filters = useMemo(() => toAssetFilters(initial), [initial])
  const { data, isError, refetch } = useAssets(filters)
  const status = searchStatus({ isError, data })
  const assets = useMemo(() => (data ? sortAssets(data, orden) : undefined), [data, orden])
  const { data: sources = NO_SOURCES } = useSources()
  const { data: corridors = NO_CORRIDORS, isLoading: loadingCorridors } = useCorridors()
  const chips = useMemo(() => buildChips(initial), [initial])
  const formKey = `${initial.zone ?? ''}|${initial.corridor ?? ''}|${initial.minAreaM2 ?? ''}|${initial.maxAreaM2 ?? ''}`

  const go = useCallback((state: SearchState, nextOrden: SortKey = orden) => {
    const qs = toQueryString(state, nextOrden)
    router.replace(qs ? `/buscar?${qs}` : '/buscar')
  }, [router, orden])

  useEffect(() => {
    saveResultsUrl(`${window.location.pathname}${window.location.search}`)
  }, [initial, orden])

  const searchKey = useMemo(() => JSON.stringify(filters), [filters])
  const lastTracked = useRef<string | null>(null)
  useEffect(() => {
    if (!data || lastTracked.current === searchKey) return
    lastTracked.current = searchKey
    track('search_submitted', {
      type: initial.type ?? null,
      operation: initial.operation ?? null,
      zone: initial.zone ?? null,
      corridor: initial.corridor ?? null,
      minAreaM2: initial.minAreaM2 ?? null,
      maxAreaM2: initial.maxAreaM2 ?? null,
      resultCount: data.length,
    })
  }, [data, searchKey, initial])

  const resultCount = data?.length ?? 0
  const onOpen = useCallback(
    (asset: Asset, position: number) => track('result_viewed', { assetId: asset.id, position, resultCount }),
    [resultCount],
  )

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6">
      <h1 className="font-wide text-2xl font-bold text-forest">Buscar propiedades</h1>

      <FilterForm key={formKey} state={initial} corridors={corridors} loadingCorridors={loadingCorridors} onNavigate={go} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <SaveSearchButton state={initial} orden={orden} />
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          Ordenar por
          <Select value={orden} onChange={(e) => go(initial, e.target.value as SortKey)} className="w-auto min-w-48">
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => <option key={k} value={k}>{SORT_LABELS[k]}</option>)}
          </Select>
        </label>
      </div>

      {dropped.length > 0 && (
        <p role="status" className="mt-4 rounded-md border border-sand bg-sand/30 px-3 py-2 text-sm text-ink">
          Quitamos {dropped.map((d) => `«${d.label}»`).join(', ')} porque ese filtro no aplica a {initial.type ? TYPE_LABELS[initial.type].toLowerCase() : 'este tipo'}.
        </p>
      )}

      {chips.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Filtros activos">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                onClick={() => go(removeFilter(initial, chip.key as FilterKey))}
                aria-label={`Quitar filtro: ${chip.label}`}
                className="rounded-full border border-forest bg-paper px-3 py-1.5 text-sm text-forest hover:bg-forest hover:text-paper"
              >
                {chip.label} <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-label="Resultados">
          {status === 'cargando' && <Skeleton />}
          {status === 'error' && (
            <div role="alert" className="rounded-xl border border-red-800/40 bg-paper p-4 text-ink">
              <p>No pudimos cargar las propiedades.</p>
              <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">
                Reintentar
              </button>
            </div>
          )}
          {status === 'vacio' && (
            <div className="rounded-xl border border-ink/15 bg-paper p-4 text-ink">
              <p>Ninguna propiedad cumple estos filtros.</p>
              <Link href={requirementLink(initial)} className={`${primaryButtonClass} mt-3`}>
                Crear requerimiento
              </Link>
              {chips.length > 0 && (
                <button type="button" onClick={() => go({})} className="ml-4 mt-2 font-semibold text-forest underline">
                  Quitar todos los filtros
                </button>
              )}
            </div>
          )}
          {status === 'resultados' && assets && (
            <>
              <p className="mb-3 text-sm text-slate" aria-live="polite">
                {assets.length} {assets.length === 1 ? 'propiedad' : 'propiedades'}
              </p>
              <ul className="space-y-3">
                {assets.map((a, i) => (
                  <MemoPropertyCard key={a.id} asset={a} sources={sources} position={i + 1} onOpen={onOpen} />
                ))}
              </ul>
            </>
          )}
        </section>
        <aside>
          <ZoneMap assets={data} />
        </aside>
      </div>
    </div>
  )
}

function formDefaults(s: SearchState): FilterValues {
  return {
    zone: s.zone ?? '',
    corridor: s.corridor ?? '',
    minAreaM2: s.minAreaM2 === undefined ? '' : String(s.minAreaM2),
    maxAreaM2: s.maxAreaM2 === undefined ? '' : String(s.maxAreaM2),
  }
}
