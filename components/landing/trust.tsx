const PILLARS = [
  {
    title: 'Trazabilidad de referidos',
    description:
      'Cada referido queda ligado de forma permanente a su origen. El primer referidor siempre se lleva el crédito, sin disputas.',
  },
  {
    title: 'Seguimiento de prospectos',
    description:
      'Sabe exactamente de dónde vino cada prospecto y sigue su estatus en todo el proceso.',
  },
  {
    title: 'Visibilidad de comisiones',
    description:
      'Consulta tus ganancias estimadas y confirmadas en tiempo real. Sin sorpresas al cerrar la operación.',
  },
]

export default function Trust() {
  return (
    <section className="py-24 px-6 bg-zinc-50">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16">
          <span className="text-xs font-medium tracking-widest uppercase text-zinc-400">
            Transparencia
          </span>
          <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
            Construido con confianza, respaldado por datos
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-zinc-200">
          {PILLARS.map((pillar) => (
            <div key={pillar.title} className="flex flex-col gap-3 py-8 md:py-0 md:px-10 first:md:pl-0 last:md:pr-0">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <h3 className="text-base font-semibold text-zinc-900">{pillar.title}</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">{pillar.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
