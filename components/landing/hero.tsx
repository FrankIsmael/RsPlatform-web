import Link from 'next/link'
import ExampleListing from './example-listing'

const OPERATIONS = [
  { value: 'renta', label: 'Renta' },
  { value: 'compra', label: 'Compra' },
]

const TYPES = [
  { value: 'industrial', label: 'Nave o bodega' },
  { value: 'comercial', label: 'Local comercial' },
  { value: 'terreno', label: 'Terreno' },
  { value: 'oficina', label: 'Oficina' },
]

const segment =
  'relative flex items-center justify-center cursor-pointer select-none rounded-md border border-ink/15 bg-paper px-3 py-2.5 text-sm text-ink transition-colors hover:border-forest/50 has-checked:border-forest has-checked:bg-forest has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-forest'

export default function Hero() {
  return (
    <section id="buscar" className="px-5 pt-10 pb-16 md:pt-16 md:pb-24 scroll-mt-16">
      <div className="mx-auto max-w-6xl grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 items-start">
        <div>
          <h1 className="font-wide font-bold text-forest text-[2.25rem] leading-[1.05] tracking-[-0.02em] sm:text-5xl lg:text-[3.6rem] max-w-[14ch]">
            Encuentra el espacio que tu operación necesita
          </h1>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-slate">
            Naves industriales, bodegas, locales, terrenos y oficinas. Cada publicación dice de
            dónde viene y cuándo se confirmó por última vez.
          </p>

          <form action="/buscar" method="get" className="mt-9 rounded-xl bg-paper p-4 sm:p-5 shadow-[0_1px_0_rgba(36,51,43,0.08),0_12px_32px_-18px_rgba(36,51,43,0.35)] border border-ink/10">
            <fieldset>
              <legend className="text-sm font-medium text-ink">¿Qué tipo de propiedad necesitas?</legend>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TYPES.map((t, i) => (
                  <label key={t.value} className={segment}>
                    <input type="radio" name="tipo" value={t.value} defaultChecked={i === 0} className="sr-only" />
                    {t.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr_8.5rem]">
              <fieldset>
                <legend className="sr-only">Operación</legend>
                <div className="grid grid-cols-2 gap-2 sm:w-44">
                  {OPERATIONS.map((o, i) => (
                    <label key={o.value} className={segment}>
                      <input type="radio" name="operacion" value={o.value} defaultChecked={i === 0} className="sr-only" />
                      {o.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="block">
                <span className="sr-only">Ubicación</span>
                <input
                  type="text"
                  name="ubicacion"
                  placeholder="Ciudad o corredor"
                  autoComplete="off"
                  className="w-full rounded-md border border-ink/15 bg-paper px-3 py-2.5 text-base sm:text-sm text-ink placeholder:text-slate/80 focus:border-forest focus:outline-none focus-visible:outline-2 focus-visible:outline-forest"
                />
              </label>

              <label className="block">
                <span className="sr-only">Superficie mínima en metros cuadrados</span>
                <input
                  type="number"
                  name="m2"
                  min={0}
                  inputMode="numeric"
                  placeholder="m² mínimo"
                  className="w-full rounded-md border border-ink/15 bg-paper px-3 py-2.5 text-base sm:text-sm text-ink placeholder:text-slate/80 focus:border-forest focus:outline-none focus-visible:outline-2 focus-visible:outline-forest"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                className="rounded-md bg-forest px-6 py-3 text-base font-semibold text-paper hover:bg-forest-deep transition-colors"
              >
                Buscar propiedades
              </button>
              <Link
                href="#requerimiento"
                className="text-sm font-medium text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest"
              >
                ¿No sabes qué filtros usar? Describe lo que necesitas
              </Link>
            </div>
          </form>
          <p className="mt-3 text-sm text-slate">Buscar no requiere cuenta.</p>
        </div>

        <ExampleListing />
      </div>
    </section>
  )
}
