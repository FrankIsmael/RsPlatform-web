import Link from 'next/link'

type Field = { label: string; value: string; from?: string }

const UNDERSTOOD: Field[] = [
  { label: 'Tipo', value: 'Nave o bodega, en renta', from: 'bodega … al mes' },
  { label: 'Zona', value: 'Querétaro, sobre la carretera 57', from: 'cerca de la 57 en Querétaro' },
  { label: 'Superficie', value: '2,000 a 3,000 m²', from: 'de 2 a 3 mil metros' },
  { label: 'Presupuesto', value: 'Hasta $200,000 al mes', from: 'hasta 200 mil al mes' },
  { label: 'Indispensable', value: '2 andenes', from: 'con 2 andenes' },
  { label: 'Para cuándo', value: 'Enero 2027', from: 'para enero' },
]

function Arrow() {
  return (
    <span aria-hidden="true" className="flex items-center justify-center py-2 lg:py-0 lg:px-1 text-forest/50">
      <svg viewBox="0 0 24 24" className="size-6 rotate-90 lg:rotate-0" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="M4 12h15M14 6l6 6-6 6" />
      </svg>
    </span>
  )
}

export default function AiFlow() {
  return (
    <section className="px-5 py-16 md:py-24 border-b border-ink/10">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-[60ch]">
          <h2 className="font-wide text-3xl md:text-4xl font-bold leading-[1.1] tracking-[-0.015em] text-forest">
            Escríbelo como se lo dirías a un broker
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-slate">
            Si prefieres no llenar pasos, escribe tu necesidad en un mensaje. Usamos IA para
            ordenarla en criterios de búsqueda y te mostramos qué entendimos antes de buscar.
          </p>
        </div>

        <ol className="mt-12 grid items-stretch lg:grid-cols-[1fr_auto_1.25fr_auto_1fr_auto_1fr]">
          {/* 1 */}
          <li className="flex flex-col">
            <h3 className="text-sm font-semibold text-ink"><span className="text-forest">1.</span> Lo escribes</h3>
            <blockquote className="mt-3 flex-1 rounded-xl rounded-tl-sm bg-paper border border-ink/10 p-4 text-[0.95rem] leading-relaxed text-ink">
              «Busco una bodega de 2 a 3 mil metros cerca de la 57 en Querétaro, con 2 andenes,
              para enero. Puedo pagar hasta 200 mil al mes.»
            </blockquote>
          </li>
          <Arrow />

          {/* 2 */}
          <li className="flex flex-col">
            <h3 className="text-sm font-semibold text-ink"><span className="text-forest">2.</span> Esto entendimos</h3>
            <div className="mt-3 flex-1 rounded-xl bg-paper border border-ink/10 p-4">
              <dl className="divide-y divide-ink/10">
                {UNDERSTOOD.map((f) => (
                  <div key={f.label} className="py-2 first:pt-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-sm text-slate">{f.label}</dt>
                      <dd className="text-sm font-semibold text-ink text-right">{f.value}</dd>
                    </div>
                    {f.from && (
                      <p className="mt-0.5 text-xs text-slate">
                        De tu texto: <span className="border-b-2 border-sand">«{f.from}»</span>
                      </p>
                    )}
                  </div>
                ))}
              </dl>
            </div>
          </li>
          <Arrow />

          {/* 3 */}
          <li className="flex flex-col">
            <h3 className="text-sm font-semibold text-ink"><span className="text-forest">3.</span> Tú confirmas</h3>
            <div className="mt-3 flex-1 rounded-xl bg-paper border border-ink/10 p-4">
              <p className="text-sm leading-relaxed text-ink">
                No mencionaste altura libre ni capacidad eléctrica. ¿Alguna es indispensable?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['Altura libre', 'Capacidad eléctrica', 'Todavía no lo sé'].map((c) => (
                  <span key={c} className="rounded-md border border-ink/15 px-2.5 py-1 text-xs text-ink">
                    {c}
                  </span>
                ))}
              </div>
              <p className="mt-4 text-sm font-semibold text-forest">Corregir o confirmar requerimiento</p>
            </div>
          </li>
          <Arrow />

          {/* 4 */}
          <li className="flex flex-col">
            <h3 className="text-sm font-semibold text-ink"><span className="text-forest">4.</span> Recibes coincidencias explicadas</h3>
            <div className="mt-3 flex-1 rounded-xl bg-forest p-4 text-paper">
              <p className="text-sm text-paper/80">Nave en renta, El Marqués</p>
              <p className="mt-1 font-semiwide text-base font-bold">Cumple 4 de 4 criterios indispensables</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                <li className="flex gap-2"><span aria-hidden="true" className="text-lime">✓</span> Zona, superficie, presupuesto, andenes</li>
                <li className="flex gap-2"><span aria-hidden="true" className="text-sand">?</span> Fecha de disponibilidad por confirmar</li>
              </ul>
            </div>
          </li>
        </ol>

        <div className="mt-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <p className="max-w-[62ch] text-sm leading-relaxed text-slate">
            La IA solo ordena lo que tú escribiste: no busca, no califica propiedades y no
            completa datos que no diste. Nada se guarda hasta que lo confirmas, y siempre puedes
            usar el formulario paso a paso.
          </p>
          <Link
            href="/requerimiento?modo=texto"
            className="self-start rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep transition-colors"
          >
            Escribir mi requerimiento
          </Link>
        </div>
      </div>
    </section>
  )
}
