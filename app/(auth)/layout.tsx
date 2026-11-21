import Link from 'next/link'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-zinc-950">
      <Link href="/" className="mb-8 text-xl font-semibold tracking-tight text-white">
        Inmobiliaria
      </Link>
      {children}
    </div>
  )
}
