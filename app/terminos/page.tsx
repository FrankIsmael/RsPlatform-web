import type { Metadata } from 'next'
import LegalPage from '@/components/legal/legal-page'

export const metadata: Metadata = { title: 'Términos — Inmobiliaria' }

export default function TermsPage() {
  return (
    <LegalPage title="Términos">
      <section>
        <h2 className="text-xl font-semibold text-forest">Sobre las publicaciones</h2>
        <p className="mt-2">
          Cada publicación indica su fuente y fecha de última actualización. La disponibilidad solo
          se muestra como confirmada cuando hay evidencia y fecha.
        </p>
      </section>
      <section>
        <h2 className="text-xl font-semibold text-forest">Datos por confirmar</h2>
        <p className="mt-2">
          Los datos que la fuente no proporciona se muestran como «Por confirmar» o «No
          proporcionado»; no los inferimos.
        </p>
      </section>
      <section>
        <h2 className="text-xl font-semibold text-forest">Condiciones de uso</h2>
        <p className="mt-2">Pendiente de redacción legal.</p>
      </section>
    </LegalPage>
  )
}
