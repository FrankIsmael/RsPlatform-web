type Row = { label: string; value: string; pending?: boolean }

const ROWS: Row[] = [
  { label: 'Superficie construida', value: '4,800 m²' },
  { label: 'Altura libre', value: '10.5 m' },
  { label: 'Andenes', value: '6 con rampa niveladora' },
  { label: 'Patio de maniobras', value: '35 m de fondo' },
  { label: 'Capacidad eléctrica', value: 'Por confirmar', pending: true },
  { label: 'Uso de suelo', value: 'Por confirmar', pending: true },
]

export default function ExampleListing() {
  return (
    <figure className="lg:mt-3" aria-labelledby="ficha-ejemplo-caption">
      <article className="relative rounded-xl border border-ink/15 bg-paper">
        <div className="border-b border-ink/10 px-5 pt-5 pb-4 sm:px-6">
          <p className="text-sm text-slate">Nave industrial en renta</p>
          <h2 className="mt-1 text-lg font-semibold text-ink leading-snug">
            Parque industrial, El Marqués, Qro.
          </h2>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="font-wide text-3xl font-bold tracking-tight text-forest">$ 412,800</span>
            <span className="text-sm text-slate">MXN al mes, $86 por m²</span>
          </p>
        </div>

        <dl className="px-5 sm:px-6 divide-y divide-ink/10">
          {ROWS.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-sm text-slate">{row.label}</dt>
              <dd
                className={
                  row.pending
                    ? 'text-sm italic text-slate'
                    : 'font-semiwide text-sm font-semibold text-ink text-right'
                }
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="m-2 mt-3 rounded-lg bg-ivory px-4 py-3.5 sm:px-5">
          <p className="flex items-center gap-2.5 text-sm font-semibold text-ink">
            <span aria-hidden="true" className="inline-block size-3 rounded-full bg-lime ring-2 ring-forest" />
            Disponibilidad confirmada por el anunciante el 14 nov 2026
          </p>
          <p className="mt-1.5 pl-[1.375rem] text-sm text-slate">
            Fuente: envío directo del broker. Actualizada hace 6 días.
          </p>
        </div>
      </article>
      <figcaption id="ficha-ejemplo-caption" className="mt-3 text-sm text-slate">
        Ficha de ejemplo. Lo que la fuente no proporciona aparece como «Por confirmar», nunca
        como un dato supuesto.
      </figcaption>
    </figure>
  )
}
