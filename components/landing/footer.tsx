import Link from 'next/link'

const LINKS = [
  { label: 'Cómo funciona', href: '#how-it-works' },
  { label: 'Beneficios', href: '#benefits' },
  { label: 'Contacto', href: '#contact' },
  { label: 'Términos', href: '/terms' },
  { label: 'Privacidad', href: '/privacy' },
]

export default function Footer() {
  return (
    <footer className="border-t border-zinc-100 py-10 px-6">
      <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <span className="text-sm font-semibold tracking-tight text-zinc-500">Habita</span>
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-xs text-zinc-400 hover:text-emerald-600 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <span className="text-xs text-zinc-400">
          © {new Date().getFullYear()} Habita
        </span>
      </div>
    </footer>
  )
}
