import type { Metadata } from 'next'
import { Archivo } from 'next/font/google'
import './globals.css'
import Providers from './providers'

const archivo = Archivo({
  variable: '--font-archivo',
  subsets: ['latin', 'latin-ext'],
  axes: ['wdth'],
})

export const metadata: Metadata = {
  title: 'Inmobiliaria — Naves, locales, terrenos y oficinas',
  description:
    'Busca naves industriales, bodegas, locales comerciales, terrenos y oficinas con fuente y fecha de actualización a la vista, o describe lo que necesitas y te presentamos opciones.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-ivory text-ink font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
