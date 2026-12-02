'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { useAsset, useSources } from '@/lib/hooks/assets'
import { track } from '@/lib/analytics'
import { withRequiredAttributes } from '@/lib/asset-attributes'
import { operationLabel, typeLabel } from '@/lib/utils/search-filters'
import {
  availabilityText, compareListings, confirmedByText, formatArea, formatAttributeValue, formatDate,
  formatPrice, groupAttributes, sortListings,
} from '@/lib/utils/listing-format'
import { buildWhatsappShareUrl, describeProperty } from '@/lib/utils/property-share'
import AvailabilityBadge from './availability-badge'
import ContactForm from './contact-form'
import ReportErrorForm from './report-error-form'
import ShortlistButton from './shortlist-button'

export default function PropertyDetail({ id }: { id: string }) {
  const { data: asset, isLoading, isError, refetch } = useAsset(id)
  const { data: sources = [] } = useSources()
  const [contactOpen, setContactOpen] = useState(false)
  const [leadAction, setLeadAction] = useState<'CONTACT' | 'VISIT'>('CONTACT')
  const [reportOpen, setReportOpen] = useState(false)

  useEffect(() => {
    if (asset) track('property_viewed', { assetId: asset.id })
  }, [asset])

  if (isLoading) {
    return <div className="mx-auto max-w-3xl animate-pulse space-y-4 px-5 py-6" aria-busy="true" aria-label="Cargando propiedad">
      <div className="h-8 w-2/3 rounded bg-ink/10" /><div className="h-12 w-1/2 rounded bg-ink/10" /><div className="h-48 rounded bg-ink/10" />
    </div>
  }
  if (isError) {
    return (
      <div role="alert" className="mx-auto max-w-3xl px-5 py-6 text-ink">
        <p>No pudimos cargar la propiedad.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold text-forest underline">Reintentar</button>
      </div>
    )
  }
  if (!asset) notFound()

  const listings = sortListings(asset.listings)
  const main = listings[0]
  const sourceOf = (sourceId: string) => sources.find((s) => s.id === sourceId)
  const diff = listings.length >= 2 ? compareListings(listings[0], listings[1]) : null

  return (
    <article className="mx-auto max-w-3xl px-5 py-6">
      <Link href="/buscar" className="text-sm font-medium text-forest underline">Volver a resultados</Link>
      <p className="mt-4 text-sm text-slate">
        {typeLabel(asset.type)}{main ? ` · ${operationLabel(main.operation)}` : ''}
      </p>
      <h1 className="mt-1 text-2xl font-semibold leading-snug text-ink">{asset.title}</h1>
      {main ? (
        <p className="mt-3 font-wide text-3xl font-bold tracking-tight text-forest">{formatPrice(main)}</p>
      ) : (
        <p className="mt-3 italic text-slate">Sin publicaciones</p>
      )}
      <p className="mt-2 text-ink">{asset.zone} · {asset.corridor}</p>
      <div className="mt-3"><ShortlistButton assetId={asset.id} /></div>
      {main && (
        <div className="mt-3">
          <AvailabilityBadge status={main.status} />
          <p className="mt-2 text-sm text-slate">{availabilityText(main)}</p>
          {confirmedByText(main) && <p className="text-sm text-slate">{confirmedByText(main)}</p>}
        </div>
      )}

      <section className="mt-6 rounded-xl border border-ink/15 bg-paper p-4" aria-label="Foto">
        {asset.photoUrl ? (
          // Solo llega aquí una foto con licencia.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={asset.photoUrl} alt={asset.title} className="w-full rounded-lg" />
        ) : (
          <p className="text-sm text-slate">
            No tenemos una foto con licencia de esta propiedad.{' '}
            {main && sourceOf(main.sourceId) && (
              <a href={sourceOf(main.sourceId)!.url} target="_blank" rel="noopener noreferrer" className="font-medium text-forest underline">
                Ver fotos en {sourceOf(main.sourceId)!.name}
              </a>
            )}
          </p>
        )}
      </section>

      <section className="mt-6" aria-labelledby="atributos">
        <h2 id="atributos" className="text-lg font-semibold text-ink">Características</h2>
        <dl className="mt-2 divide-y divide-ink/10 rounded-xl border border-ink/15 bg-paper px-4">
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-sm text-slate">Superficie</dt>
            <dd className={`text-sm ${asset.areaM2 === null ? 'italic text-slate' : 'font-semibold text-ink'}`}>{formatArea(asset.areaM2)}</dd>
          </div>
        </dl>
        {groupAttributes(withRequiredAttributes(asset.type, asset.attributes)).map((group) => (
          <div key={group.title} className="mt-4">
            <h3 className="text-sm font-semibold text-forest">{group.title}</h3>
            <dl className="mt-1 divide-y divide-ink/10 rounded-xl border border-ink/15 bg-paper px-4">
              {group.items.map((a) => (
                <div key={a.key} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-sm text-slate">{a.label}</dt>
                  <dd className={`text-sm ${a.state === 'PROVIDED' ? 'font-semibold text-ink' : 'italic text-slate'}`}>
                    {formatAttributeValue(a.state, a.value)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </section>

      <section className="mt-6" aria-labelledby="publicaciones">
        <h2 id="publicaciones" className="text-lg font-semibold text-ink">Publicaciones de esta propiedad</h2>
        {listings.length === 0 ? (
          <p className="mt-2 text-sm text-slate">Esta propiedad todavía no tiene publicaciones.</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {listings.map((l) => (
              <li key={l.id} className="rounded-xl border border-ink/15 bg-paper p-4">
                <p className="font-semibold text-ink">{formatPrice(l)}</p>
                <p className="text-sm text-ink">Fuente: {l.sourceName ?? sourceOf(l.sourceId)?.name ?? 'Por confirmar'}</p>
                <div className="mt-2"><AvailabilityBadge status={l.status} /></div>
                <p className="mt-1 text-sm text-slate">Actualizada el {formatDate(l.updatedAt)}. {availabilityText(l)}</p>
                {confirmedByText(l) && <p className="text-sm text-slate">{confirmedByText(l)}</p>}
              </li>
            ))}
          </ul>
        )}
        {diff && (
          <p className="mt-3 rounded-lg bg-ivory p-3 text-sm text-ink">
            {diff.priceDelta === null
              ? 'No podemos comparar el precio: una de las publicaciones no lo indica.'
              : diff.priceDelta === 0
                ? 'Las dos publicaciones tienen el mismo precio.'
                : `La publicación más reciente es ${Math.abs(diff.priceDelta).toLocaleString('es-MX')} ${main.currency} ${diff.priceDelta > 0 ? 'más cara' : 'más barata'} que la anterior.`}
            {diff.sameSource ? ' Ambas vienen de la misma fuente.' : ' Vienen de fuentes distintas.'}
          </p>
        )}
      </section>

      {main && (
        <section className="mt-8" aria-label="Contacto">
          {contactOpen ? (
            <div>
              <div className="mb-4 flex gap-2" role="group" aria-label="Tipo de solicitud">
                {(['CONTACT', 'VISIT'] as const).map((action) => (
                  <button key={action} type="button" aria-pressed={leadAction === action} onClick={() => setLeadAction(action)} className={`rounded-full border px-4 py-2 text-sm font-semibold ${leadAction === action ? 'border-forest bg-forest text-paper' : 'border-ink/20 text-ink'}`}>
                    {action === 'VISIT' ? 'Solicitar visita' : 'Solicitar contacto'}
                  </button>
                ))}
              </div>
              <ContactForm key={leadAction} action={leadAction} assetId={asset.id} listingId={main.id} listingVersion={main.version} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="w-full rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep"
            >
              Solicitar contacto o visita
            </button>
          )}
        </section>
      )}

      <section className="mt-6 flex flex-wrap gap-3" aria-label="Compartir y reportar">
        <button
          type="button"
          onClick={() => {
            track('whatsapp_opened', { assetId: asset.id })
            window.open(buildWhatsappShareUrl(`Mira esta propiedad: ${describeProperty(asset)}.`, window.location.href), '_blank', 'noopener,noreferrer')
          }}
          className="rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold text-ink"
        >
          Compartir por WhatsApp
        </button>
        <button
          type="button"
          aria-expanded={reportOpen}
          onClick={() => setReportOpen((open) => !open)}
          className="rounded-full border border-ink/20 px-4 py-2 text-sm font-semibold text-ink"
        >
          Reportar error
        </button>
      </section>
      {reportOpen && (
        <section className="mt-4 rounded-xl border border-ink/15 bg-paper p-4" aria-labelledby="reportar">
          <h2 id="reportar" className="mb-3 text-lg font-semibold text-ink">Reportar un error</h2>
          <ReportErrorForm assetId={asset.id} listings={listings} />
        </section>
      )}
    </article>
  )
}
