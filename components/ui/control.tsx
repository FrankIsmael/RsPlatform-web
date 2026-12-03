import type { ReactNode, SelectHTMLAttributes } from 'react'

export const controlClass =
  'block h-11 w-full rounded-lg border border-ink/20 bg-white px-3 text-base text-ink placeholder:text-slate/70 transition-colors hover:border-ink/40 focus:border-forest focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-forest disabled:cursor-not-allowed disabled:bg-ink/[0.04] disabled:text-slate aria-[invalid=true]:border-red-800'

export const textareaClass = controlClass.replace('h-11 ', 'min-h-24 py-2.5 ')

export const labelClass = 'text-sm font-medium text-ink'

export const primaryButtonClass =
  'inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-base font-semibold text-paper transition-colors hover:bg-forest-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:opacity-60'

export const secondaryButtonClass =
  'inline-flex h-11 items-center justify-center rounded-lg border border-forest bg-transparent px-5 text-base font-semibold text-forest transition-colors hover:bg-forest/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:opacity-60'

export function Field({ label, error, children, className = '' }: { label: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className={labelClass}>{label}</span>
      {children}
      {error && <span role="alert" className="text-sm text-red-800">{error}</span>}
    </label>
  )
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select {...props} className={`${controlClass} appearance-none pr-9 ${className}`}>
        {children}
      </select>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 fill-none stroke-slate stroke-2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  )
}
