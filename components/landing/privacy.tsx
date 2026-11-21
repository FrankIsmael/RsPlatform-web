import Link from 'next/link'

export default function Privacy() {
  return (
    <section className="px-5 py-16 md:py-20">
      <div className="mx-auto max-w-6xl grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
        <div className="max-w-[60ch]">
          <h2 className="font-semiwide text-2xl md:text-3xl font-bold leading-tight text-ink">
            Tu requerimiento puede permanecer privado
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate">
            Si buscas para una expansión que todavía no es pública, tu requerimiento se comparte
            solo con las personas involucradas en atenderlo. No aparece en buscadores ni en páginas
            públicas, y te decimos para qué usamos cada dato que te pedimos.
          </p>
        </div>
        <Link
          href="/requerimiento?privado=1"
          className="self-start md:self-auto rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep transition-colors"
        >
          Crear requerimiento privado
        </Link>
      </div>
    </section>
  )
}
