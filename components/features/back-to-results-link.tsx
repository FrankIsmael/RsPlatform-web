'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

const linkClassName = 'inline-flex min-h-11 items-center text-sm font-medium text-forest underline'

function cameFromSearch(): boolean {
  if (!document.referrer) return false
  const referrer = new URL(document.referrer)
  return referrer.origin === window.location.origin && referrer.pathname === '/buscar'
}

export default function BackToResultsLink() {
  const router = useRouter()
  return (
    <Link
      href="/buscar"
      className={linkClassName}
      onClick={(event) => {
        if (!cameFromSearch()) return
        event.preventDefault()
        router.back()
      }}
    >
      ← Volver a resultados
    </Link>
  )
}
