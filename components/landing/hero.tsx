import Link from 'next/link'

export default function Hero() {
  return (
    <section className="pt-40 pb-28 px-6">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-block text-xs font-medium tracking-widest uppercase text-emerald-600 mb-6">
          Bienes raíces en comunidad
        </span>
        <h1 className="text-5xl md:text-6xl font-semibold tracking-tight text-zinc-200 leading-tight mb-6">
          Tu red es tu mayor activo.
        </h1>
        <p className="text-lg text-zinc-500 max-w-xl mx-auto leading-relaxed mb-10">
          Una plataforma donde cada referido queda registrado, cada prospecto tiene un origen
          y cada operación genera la comisión que le corresponde.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="#how-it-works"
            className="w-full sm:w-auto text-sm font-medium border border-zinc-200 text-zinc-400 px-6 py-3 rounded-full hover:border-emerald-600 transition-colors"
          >
            Ver cómo funciona
          </Link>
          <Link
            href="/register"
            className="w-full sm:w-auto text-sm font-medium bg-zinc-900 text-white px-6 py-3 rounded-full hover:bg-zinc-700 hover:text-emerald-600 transition-colors"
          >
            Únete a la comunidad →
          </Link>
        </div>
      </div>
    </section>
  )
}
