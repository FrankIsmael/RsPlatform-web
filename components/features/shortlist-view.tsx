'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSession } from '@/lib/hooks/session'
import { useShortlist, useSharedShortlist, useShortlistAssets } from '@/lib/hooks/shortlist'
import { MAX_SHORTLIST, buildComparison } from '@/lib/shortlist/shortlist'

function ComparisonTable({ assetIds, onRemove }: { assetIds: string[]; onRemove?: (id: string) => void }) {
  const { assets, isLoading, isError } = useShortlistAssets(assetIds)
  if (isLoading) return <div aria-busy="true" aria-label="Cargando comparación" className="h-40 animate-pulse rounded-xl bg-ink/10" />
  if (isError) return <p role="alert" className="text-red-700">No pudimos cargar algunas propiedades.</p>
  const table = buildComparison(assetIds, assets)
  return (
    <div className="overflow-x-auto rounded-xl border border-ink/15 bg-paper">
      <table className="min-w-full text-left text-sm">
        <caption className="sr-only">Comparación de propiedades</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 bg-paper p-3 text-slate">Atributo</th>
            {table.columns.map((c) => (
              <th key={c.assetId} scope="col" className="min-w-40 p-3 align-top text-ink">
                {c.title}
                {c.unavailable && <span className="mt-1 block text-xs font-semibold text-red-700">Ya no está disponible</span>}
                {onRemove && <button type="button" onClick={() => onRemove(c.assetId)} className="mt-1 block text-xs font-medium text-forest underline">Quitar</button>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink/10">
          {table.rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="sticky left-0 bg-paper p-3 font-normal text-slate">{row.label}</th>
              {row.values.map((v, i) => (
                <td key={table.columns[i].assetId} className={`p-3 ${v === 'Por confirmar' ? 'italic text-slate' : 'text-ink'}`}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ShortlistView() {
  const { user, isLoading } = useSession()
  const { list, remove, share, revoke } = useShortlist(user?.id ?? null)
  const [copied, setCopied] = useState(false)
  if (isLoading) return <div aria-busy="true" className="mx-auto h-40 max-w-5xl animate-pulse px-5 py-6" />
  if (!user) {
    return <p className="mx-auto max-w-5xl px-5 py-6 text-ink">Entra para ver tu lista corta. <Link href="/login?next=/lista-corta" className="font-semibold text-forest underline">Iniciar sesión</Link></p>
  }
  const link = list.shareToken ? `${window.location.origin}/lista-corta/${list.shareToken}` : null
  return (
    <div className="mx-auto max-w-5xl px-5 py-6">
      <h1 className="text-2xl font-semibold text-ink">Mi lista corta</h1>
      <p className="mt-1 text-sm text-slate">{list.assetIds.length} de {MAX_SHORTLIST} propiedades</p>
      {list.assetIds.length === 0 ? (
        <p className="mt-4 text-ink">Todavía no guardas propiedades. <Link href="/buscar" className="font-semibold text-forest underline">Buscar propiedades</Link></p>
      ) : (
        <div className="mt-4 space-y-4">
          <ComparisonTable assetIds={list.assetIds} onRemove={remove} />
          <section aria-label="Compartir" className="rounded-xl border border-ink/15 bg-paper p-4">
            <h2 className="font-semibold text-ink">Compartir con tu equipo</h2>
            <p className="text-sm text-slate">La liga es de solo lectura y no incluye tu requerimiento. Puedes revocarla cuando quieras.</p>
            {link ? (
              <div className="mt-2 space-y-2">
                <input readOnly value={link} aria-label="Liga para compartir" onFocus={(e) => e.currentTarget.select()} className="w-full rounded border border-ink/20 p-2 text-sm" />
                <div className="flex gap-4">
                  <button type="button" onClick={async () => { await navigator.clipboard?.writeText(link); setCopied(true) }} className="min-h-11 text-sm font-semibold text-forest underline">{copied ? 'Copiada' : 'Copiar liga'}</button>
                  <button type="button" onClick={() => { revoke(); setCopied(false) }} className="min-h-11 text-sm font-semibold text-red-700 underline">Revocar liga</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => share()} className="mt-2 min-h-11 rounded-lg bg-forest px-4 text-sm font-semibold text-ivory">Crear liga para compartir</button>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

export function SharedShortlistView({ token }: { token: string }) {
  const shared = useSharedShortlist(token)
  if (!shared) {
    return <p className="mx-auto max-w-5xl px-5 py-6 text-ink">Esta liga no existe o ya fue revocada. Pide una nueva a quien te la compartió.</p>
  }
  return (
    <div className="mx-auto max-w-5xl px-5 py-6">
      <h1 className="text-2xl font-semibold text-ink">Lista corta compartida</h1>
      <p className="mt-1 text-sm text-slate">Solo lectura · {shared.assetIds.length} propiedades</p>
      <div className="mt-4"><ComparisonTable assetIds={shared.assetIds} /></div>
    </div>
  )
}
