import Link from 'next/link'

export default function SiteHeader() {
  return (
    <header className="border-b border-ink/10 bg-ivory">
      <div className="mx-auto flex h-14 max-w-6xl items-center px-5">
        <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest inline-flex min-h-11 items-center">Inmobiliaria</Link>
      </div>
    </header>
  )
}
