'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { readResultsUrl } from '@/lib/utils/results-url'

const subscribe = () => () => {}
const readServerUrl = () => '/buscar'

export default function BackToResultsLink() {
  const href = useSyncExternalStore(subscribe, readResultsUrl, readServerUrl)

  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-sm font-medium text-forest underline">
      ← Volver a resultados
    </Link>
  )
}
