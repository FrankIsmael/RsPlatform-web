import Link from 'next/link'

export default function FinalCta() {
  return (
    <section id="contact" className="py-28 px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-4xl md:text-5xl font-semibold tracking-tight text-zinc-200 leading-tight mb-5">
          ¿Listo para convertir contactos en comisiones?
        </h2>
        <p className="text-base text-zinc-400 mb-10">
          Únete a la comunidad. Tu primer referido puede estar más cerca de lo que crees.
        </p>
        <Link
          href="/register"
          className="inline-flex items-center gap-2 text-sm font-medium bg-zinc-900 text-white px-8 py-4 rounded-full hover:bg-zinc-700 hover:text-emerald-600 transition-colors"
        >
          Únete a la comunidad →
        </Link>
      </div>
    </section>
  )
}
