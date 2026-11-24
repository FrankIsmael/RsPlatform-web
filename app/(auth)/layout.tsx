import Link from 'next/link'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4">
      <Link href="/" className="mb-8 text-xl font-semibold tracking-tight text-forest">
        Inmobiliaria
      </Link>
      {children}
    </div>
  )
}
