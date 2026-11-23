import Link from 'next/link'

const POINTS = [
  {
    title: 'Sube tu inventario como ya lo tienes',
    body: 'Importa tu Excel o CSV. Antes de publicar ves una vista previa con los errores a corregir.',
  },
  {
    title: 'Confirma disponibilidad desde WhatsApp',
    body: 'Te llega una liga: «¿Sigue disponible?». Respondes Sí, Ya no o Cambió el precio, sin entrar a ningún panel.',
  },
  {
    title: 'Recibe requerimientos que encajan',
    body: 'Te mostramos solo las necesidades que tu inventario puede atender, con cada oportunidad registrada desde su origen.',
  },
]

export default function ForBrokers() {
  return (
    <section id="brokers" className="bg-paper border-y border-ink/10 px-5 py-16 md:py-24 scroll-mt-16">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h2 className="font-wide text-3xl md:text-4xl font-bold leading-[1.1] tracking-[-0.015em] text-forest max-w-[24ch]">
            Para brokers y propietarios: menos duplicados, más operaciones
          </h2>
          <div className="flex flex-col items-start gap-3 md:items-end">
            <Link
              href="/panel"
              className="rounded-md border-2 border-forest px-5 py-2.5 text-base font-semibold text-forest hover:bg-forest hover:text-paper transition-colors"
            >
              Publicar inventario
            </Link>
            <Link href="/backoffice" className="text-base font-semibold text-forest underline underline-offset-4">
              Backoffice del operador
            </Link>
          </div>
        </div>

        <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
          {POINTS.map((p) => (
            <div key={p.title} className="border-t-2 border-sand pt-5">
              <h3 className="text-lg font-semibold leading-snug text-ink">{p.title}</h3>
              <p className="mt-2 leading-relaxed text-slate">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
