import HeroSearchForm from './hero-search-form'
import ExampleListing from './example-listing'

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

          <HeroSearchForm />
          <p className="mt-3 text-sm text-slate">Buscar no requiere cuenta.</p>
        </div>

        <ExampleListing />
      </div>
    </section>
  )
}
