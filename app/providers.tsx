'use client'

import { useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient } from '@/lib/query-client'
import { AnalyticsNotice } from '@/components/features/analytics-notice'

export default function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => makeQueryClient())
  return (
    <QueryClientProvider client={client}>
      {children}
      <AnalyticsNotice />
    </QueryClientProvider>
  )
}
