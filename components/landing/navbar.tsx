'use client'

import { useState } from 'react'
import Link from 'next/link'
import LogoutButton from '@/components/features/logout-button'
import { useSession } from '@/lib/hooks/session'
import { toSessionNav } from '@/lib/auth/session-nav'

const NAV_LINKS = [
  { label: 'Buscar propiedades', href: '#buscar' },
  { label: 'Describir un requerimiento', href: '#requerimiento' },
]

const DESKTOP_ACTION = 'text-sm font-medium text-forest px-4 py-2 rounded-md hover:bg-forest/5 transition-colors'
const MOBILE_PRIMARY = 'text-base font-medium text-center text-paper bg-forest py-3 rounded-md'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const sessionNav = toSessionNav(useSession())

  return (
    <header className="sticky top-0 z-50 bg-ivory/95 backdrop-blur border-b border-ink/10">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 bg-paper px-3 py-2 text-sm"
      >
        Saltar al contenido
      </a>
      <div className="mx-auto max-w-6xl px-5 flex items-center justify-between h-16">
        <Link href="/" className="font-wide text-lg font-bold tracking-tight text-forest">
          Inmobiliaria
        </Link>

        <nav aria-label="Principal" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-ink/80 hover:text-forest transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          {sessionNav.status === 'anonymous' && (
            <Link href="/login" className={DESKTOP_ACTION}>
              Entrar
            </Link>
          )}
          {sessionNav.status === 'authenticated' && (
            <>
              <Link href={sessionNav.home.href} className={DESKTOP_ACTION}>
                {sessionNav.home.label}
              </Link>
              <LogoutButton className={DESKTOP_ACTION} />
            </>
          )}
        </div>

        <button
          type="button"
          className="md:hidden -mr-2 p-3 text-ink"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="menu-movil"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
            {menuOpen ? <path d="M5 5l12 12M17 5L5 17" /> : <path d="M3 6h16M3 11h16M3 16h16" />}
          </svg>
        </button>
      </div>

      {menuOpen && (
        <nav
          id="menu-movil"
          aria-label="Principal"
          className="md:hidden border-t border-ink/10 bg-ivory px-5 pb-5 pt-2 flex flex-col"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="py-3 text-base text-ink border-b border-ink/10"
            >
              {link.label}
            </Link>
          ))}
          {sessionNav.status === 'anonymous' && (
            <Link href="/login" onClick={() => setMenuOpen(false)} className={`mt-4 ${MOBILE_PRIMARY}`}>
              Entrar
            </Link>
          )}
          {sessionNav.status === 'authenticated' && (
            <div className="mt-4 flex flex-col gap-2">
              <Link href={sessionNav.home.href} onClick={() => setMenuOpen(false)} className={MOBILE_PRIMARY}>
                {sessionNav.home.label}
              </Link>
              <LogoutButton className="w-full text-base font-medium text-forest py-3 rounded-md border-2 border-forest" />
            </div>
          )}
        </nav>
      )}
    </header>
  )
}
