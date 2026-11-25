'use client'

import { useRouter } from 'next/navigation'
import { useLogout } from '@/lib/hooks/session'

export default function LogoutButton({ className }: { className: string }) {
  const router = useRouter()
  // refresh descarta las páginas privadas que el router guardó en memoria.
  const logout = useLogout(() => {
    router.replace('/')
    router.refresh()
  })

  return (
    <div className="relative">
      <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending} className={`${className} disabled:opacity-60`}>
        {logout.isPending ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
      {logout.isError && (
        <p role="alert" className="mt-2 text-sm text-red-700 md:absolute md:right-0 md:top-full md:w-64 md:rounded-md md:border md:border-red-700/40 md:bg-paper md:p-3">
          No pudimos cerrar la sesión. {logout.error.message}
        </p>
      )}
    </div>
  )
}
