import type { Metadata } from 'next'
import LegalPage from '@/components/legal/legal-page'

export const metadata: Metadata = { title: 'Aviso de privacidad — Inmobiliaria' }

export default function PrivacyPage() {
  return (
    <LegalPage title="Aviso de privacidad">
      <section>
        <h2 className="text-xl font-semibold text-forest">Qué datos pedimos y por qué</h2>
        <p className="mt-2">
          Solo pedimos datos personales cuando guardas una alerta, solicitas una comparación o
          pides contacto o visita. Te explicamos el motivo en cada paso.
        </p>
      </section>
      <section>
        <h2 className="text-xl font-semibold text-forest">Tus requerimientos son privados</h2>
        <p className="mt-2">
          Lo que describes en un requerimiento no se publica. Solo lo ven las personas que lo
          atienden, y cada acceso queda registrado.
        </p>
      </section>
      <section>
        <h2 className="text-xl font-semibold text-forest">Tus derechos</h2>
        <p className="mt-2">Pendiente: acceso, rectificación, cancelación y oposición, y medio de contacto.</p>
      </section>
    </LegalPage>
  )
}
