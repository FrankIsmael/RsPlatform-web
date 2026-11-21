const BENEFITS = [
  {
    role: 'Dueños y agentes',
    headline: 'Activa una red de referidos con ganas de mover propiedades.',
    description:
      'Publica tus propiedades y deja que la comunidad haga el contacto. Cada prospecto es rastreable y cada referido, responsable.',
  },
  {
    role: 'Referidores',
    headline: 'Comparte propiedades. Da seguimiento. Gana comisiones.',
    description:
      'Tu enlace único es tu activo. Nosotros llevamos el seguimiento; tú te enfocas en conectar a las personas correctas.',
  },
  {
    role: 'Compradores y arrendatarios',
    headline: 'Propiedades en las que puedes confiar.',
    description:
      'Descubre propiedades recomendadas por personas reales de tu red, no anuncios anónimos.',
  },
]

export default function Benefits() {
  return (
    <section id="benefits" className="py-24 px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16">
          <span className="text-xs font-medium tracking-widest uppercase text-zinc-400">
            Para quién es
          </span>
          <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight text-zinc-200">
            Hecho para cada rol
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {BENEFITS.map((item) => (
            <div
              key={item.role}
              className="border border-zinc-100 rounded-2xl p-8 hover:border-emerald-600 transition-colors flex flex-col gap-4"
            >
              <span className="text-xs font-medium tracking-widest uppercase text-emerald-600">
                {item.role}
              </span>
              <h3 className="text-lg font-semibold text-zinc-200 leading-snug">
                {item.headline}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
