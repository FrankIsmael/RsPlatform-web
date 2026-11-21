import type { ReactNode } from 'react'
import Link from 'next/link'

type LegalPageProps = {
  title: string
  children: ReactNode
}

export default function LegalPage({ title, children }: LegalPageProps) {
  return (
    <main className="mx-auto w-full max-w-[70ch] px-5 py-12 md:py-20">
      <Link href="/" className="text-sm text-forest underline-offset-4 hover:underline">
        ← Volver al inicio
      </Link>
      <h1 className="mt-6 font-wide text-3xl md:text-4xl font-bold tracking-[-0.015em] text-forest">{title}</h1>
      <p role="note" className="mt-4 rounded-lg border border-sand bg-paper px-4 py-3 text-sm text-ink">
        Texto provisional. Pendiente de revisión legal antes de publicarse en producción.
      </p>
      <div className="mt-8 space-y-6 leading-relaxed text-ink">{children}</div>
    </main>
  )
}
