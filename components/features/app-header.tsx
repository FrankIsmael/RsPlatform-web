import Link from 'next/link'
import LogoutButton from './logout-button'

export default function AppHeader() {
  return (
    <header className="border-b border-ink/10 bg-ivory">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">Inmobiliaria</Link>
        <LogoutButton className="text-sm font-medium text-forest px-3 py-2 rounded-md hover:bg-forest/5 transition-colors" />
      </div>
    </header>
  )
}
