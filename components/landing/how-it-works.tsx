const STEPS = [
  {
    number: '01',
    title: 'Descubre o publica',
    description:
      'Explora propiedades disponibles o publica la tuya. Cada propiedad tiene una página única para compartir.',
  },
  {
    number: '02',
    title: 'Comparte tu enlace de referido',
    description:
      'Genera un enlace personal para cualquier propiedad. Compártelo con tu red: nosotros registramos el origen.',
  },
  {
    number: '03',
    title: 'Cobra cuando se cierre la operación',
    description:
      'Cuando tu referido cierra una operación, tu comisión se calcula y se asigna de forma automática.',
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 px-6 bg-zinc-50">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16">
          <span className="text-xs font-medium tracking-widest uppercase text-zinc-400">
            Proceso
          </span>
          <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
            Cómo funciona
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-8">
          {STEPS.map((step) => (
            <div key={step.number} className="flex flex-col gap-4">
              <span className="text-4xl font-light text-zinc-200 select-none">
                {step.number}
              </span>
              <h3 className="text-lg font-semibold text-zinc-900">{step.title}</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
