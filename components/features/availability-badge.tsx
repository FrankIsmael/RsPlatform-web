import type { Listing } from '@/lib/api/types'
import { availabilityLight, type AvailabilityTone } from '@/lib/utils/listing-format'

const TONE_CLASSES: Record<AvailabilityTone, string> = {
  green: 'bg-forest',
  amber: 'bg-sand',
  red: 'bg-red-800',
  gray: 'bg-slate',
}

// El estado nunca se comunica sólo por color: el punto acompaña al texto.
export default function AvailabilityBadge({ status }: { status: Listing['status'] }) {
  const { label, tone } = availabilityLight(status)
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-3 py-1 text-sm font-semibold text-ink">
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${TONE_CLASSES[tone]}`} />
      {label}
    </span>
  )
}
