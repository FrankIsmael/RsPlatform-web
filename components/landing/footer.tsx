import Link from 'next/link'

const LINKS = [
  { label: 'Buscar propiedades', href: '#buscar' },
  { label: 'Describir un requerimiento', href: '#requerimiento' },
  { label: 'Para brokers y propietarios', href: '/panel' },
  { label: 'Backoffice', href: '/backoffice' },
  { label: 'Aviso de privacidad', href: '/privacidad' },
  { label: 'Términos', href: '/terminos' },
]

export default function Footer() {
  return (
    <footer className="bg-ink text-paper/80 px-5 py-12">
      <div className="mx-auto max-w-6xl flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[40ch]">
          <span className="font-wide text-lg font-bold text-paper">Inmobiliaria</span>
          <p className="mt-2 text-sm leading-relaxed">
            Naves industriales, bodegas, locales comerciales, terrenos y oficinas. Cada publicación
            atribuye su fuente y enlaza a la original cuando corresponde.
          </p>
        </div>
        <nav aria-label="Pie de página" className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-x-6">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm hover:text-paper underline-offset-4 hover:underline">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <p className="mx-auto max-w-6xl mt-10 text-xs text-paper/60">© {new Date().getFullYear()} Inmobiliaria</p>
    </footer>
  )
}
