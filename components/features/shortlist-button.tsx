'use client'

import Link from 'next/link'
import { useSession } from '@/lib/hooks/session'
import { useShortlist } from '@/lib/hooks/shortlist'
import { MAX_SHORTLIST } from '@/lib/shortlist/shortlist'

export default function ShortlistButton({ assetId }: { assetId: string }) {
  const { user } = useSession()
  const { list, add, remove } = useShortlist(user?.id ?? null)
  if (!user) {
    return <Link href={`/login?next=/propiedad/${assetId}`} className="text-sm font-medium text-forest underline">Entra para guardar en tu lista corta</Link>
  }
  const saved = list.assetIds.includes(assetId)
  const full = !saved && list.assetIds.length >= MAX_SHORTLIST
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        disabled={full}
        aria-pressed={saved}
        onClick={() => (saved ? remove(assetId) : add(assetId))}
        className="min-h-11 rounded-lg border border-forest px-4 text-sm font-semibold text-forest disabled:opacity-50"
      >
        {saved ? 'Quitar de mi lista corta' : 'Guardar en mi lista corta'}
      </button>
      <Link href="/lista-corta" className="text-sm font-medium text-forest underline">Ver lista ({list.assetIds.length})</Link>
      {full && <p role="status" className="text-sm text-slate">Tu lista ya tiene {MAX_SHORTLIST} propiedades: quita una para agregar otra.</p>}
    </div>
  )
}
