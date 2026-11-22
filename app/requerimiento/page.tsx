import type { Metadata } from 'next'
import { RequirementWizard } from '@/components/requirement/requirement-wizard'

export const metadata: Metadata = {
  title: 'Describe lo que necesitas — Inmobiliaria',
  description: 'Cuéntanos qué propiedad buscas en ocho pasos y te mostramos coincidencias explicadas.',
}

export default function RequirementPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold text-forest">Describe lo que necesitas</h1>
      <RequirementWizard />
    </main>
  )
}
