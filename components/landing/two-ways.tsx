import Link from 'next/link'

const STEPS = [
  { q: 'Qué buscas', hint: 'Renta o compra; nave, local, terreno u oficina' },
  { q: 'Dónde', hint: 'Ciudad, corredor o un radio alrededor de un punto' },
  { q: 'Cuánto espacio', hint: 'Un rango aproximado de m² está bien' },
  { q: 'Presupuesto', hint: 'Mensual o de compra, y si es flexible' },
  { q: 'Qué es indispensable', hint: 'Separado de lo que sería deseable' },
  { q: 'Para cuándo', hint: 'Fecha en la que necesitas ocupar o cerrar' },
  { q: 'Cómo te contactamos', hint: 'Correo o WhatsApp y un nombre' },
  { q: 'Privacidad', hint: 'Cómo se usan tus datos y si el requerimiento es confidencial' },
]

export default function TwoWays() {
  return (
    <section id="requerimiento" className="bg-forest text-paper px-5 py-16 md:py-24 scroll-mt-16">
      <div className="mx-auto max-w-6xl grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <div>
          <h2 className="font-wide text-3xl md:text-4xl font-bold leading-[1.1] tracking-[-0.015em] max-w-[16ch]">
            Cuéntanos lo que necesitas. Nosotros buscamos.
          </h2>
          <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-paper/85">
            No necesitas conocer todos los filtros técnicos. Describe tu necesidad y te
            presentamos las opciones que cumplen, con lo que falta por confirmar en cada una.
          </p>
          <p className="mt-4 max-w-[44ch] leading-relaxed text-paper/85">
            Cada opción dice cuántos de tus criterios indispensables cumple y cuáles quedan por
            confirmar. Sin porcentajes que no se explican.
          </p>
          <Link
            href="/requerimiento"
            className="mt-8 inline-block rounded-md bg-lime px-6 py-3 text-base font-semibold text-ink hover:bg-[#b5da55] transition-colors"
          >
            Describir mi requerimiento
          </Link>
        </div>

        <div>
          <ol className="grid gap-px overflow-hidden rounded-xl bg-paper/15 sm:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s.q} className="flex gap-4 bg-forest-deep/60 px-5 py-4">
                <span
                  aria-hidden="true"
                  className={`font-wide text-xl font-bold leading-6 tabular-nums ${i < 3 ? 'text-lime' : 'text-paper/45'}`}
                >
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold leading-6">{s.q}</p>
                  <p className="mt-0.5 text-sm leading-snug text-paper/75">{s.hint}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-paper/80">
            Para una búsqueda rápida bastan los tres primeros. En cualquier paso puedes responder
            «Todavía no lo sé».
          </p>
        </div>
      </div>
    </section>
  )
}
