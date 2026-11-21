import Link from 'next/link'

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-600/20 mb-4">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-emerald-500">
            <path d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="text-2xl font-semibold text-white mb-2">Ya estás dentro</h1>
        <p className="text-zinc-400 mb-8">
          Panel de prueba: el inicio de sesión funciona. El panel real se construirá aquí.
        </p>
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-left mb-6">
          <p className="text-xs font-mono text-zinc-500 mb-1">Sesión iniciada como (prueba)</p>
          <p className="text-sm text-zinc-200">test@habita.com</p>
          <p className="text-xs text-emerald-500 mt-1">Rol: Usuario</p>
        </div>
        <Link
          href="/"
          className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          ← Volver al inicio
        </Link>
      </div>
    </div>
  )
}
