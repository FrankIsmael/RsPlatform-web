'use client'

import { useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient } from '@/lib/query-client'

// Proveedor local para no depender de app/providers.tsx; no anida con otro porque este árbol no lo comparte.
export default function RequirementLayout({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => makeQueryClient())
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
