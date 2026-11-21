type State = { name: string; meaning: string; marker: string }

const STATES: State[] = [
  {
    name: 'Sin confirmar',
    meaning: 'La publicación existe, pero nadie ha confirmado que siga disponible.',
    marker: 'size-3 rounded-full border-2 border-slate',
  },
  {
    name: 'Reportada',
    meaning: 'La fuente la reporta disponible; todavía no hay confirmación del anunciante.',
    marker: 'size-3 rounded-full border-2 border-forest bg-[linear-gradient(90deg,var(--color-forest)_50%,transparent_50%)]',
  },
  {
    name: 'Confirmada por el anunciante',
    meaning: 'El broker o propietario la confirmó. Siempre se muestra la fecha.',
    marker: 'size-3 rounded-full bg-lime ring-2 ring-forest',
  },
  {
    name: 'En oferta o reservada',
    meaning: 'Hay una negociación en curso; puede liberarse.',
    marker: 'size-3 rotate-45 bg-sand ring-1 ring-ink/40',
  },
  {
    name: 'Rentada o vendida',
    meaning: 'Ya no está disponible. Se conserva para referencia y luego se retira.',
    marker: 'h-0.5 w-3.5 bg-ink',
  },
]

export default function Transparency() {
  return (
    <section className="px-5 py-16 md:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <h2 className="font-wide text-3xl md:text-4xl font-bold leading-[1.1] tracking-[-0.015em] text-forest max-w-[15ch]">
              Que siga en línea no quiere decir que siga disponible
            </h2>
            <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-slate">
              Por eso cada ficha muestra su fuente, la fecha de su última actualización y en qué
              estado está. Si un dato no vino de la fuente, se queda como «Por confirmar».
            </p>
            <p className="mt-4 max-w-[44ch] leading-relaxed text-slate">
              Si una misma nave aparece con varios brokers, la verás una sola vez con todas sus
              publicaciones y sus diferencias de precio a la vista.
            </p>
          </div>

          <div>
            <h3 className="text-base font-semibold text-ink">Cómo leer la disponibilidad</h3>
            <ul className="mt-4 border-t border-ink/15">
              {STATES.map((s) => (
                <li key={s.name} className="grid grid-cols-[1.25rem_1fr] gap-x-3 border-b border-ink/15 py-4 sm:grid-cols-[1.25rem_14rem_1fr]">
                  <span aria-hidden="true" className="mt-1.5 flex items-center justify-center">
                    <span className={`block ${s.marker}`} />
                  </span>
                  <span className="font-semibold text-ink">{s.name}</span>
                  <span className="col-start-2 text-sm leading-relaxed text-slate sm:col-start-3">
                    {s.meaning}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-slate">
              ¿Ves un dato incorrecto? Cada ficha tiene la opción de reportarlo.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
