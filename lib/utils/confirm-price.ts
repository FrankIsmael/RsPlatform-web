// Mismo tope que SubmitConfirmationDto del API.
export const MAX_CONFIRMED_PRICE = 999_999_999_999

export type PriceParse = { ok: true; price: number } | { ok: false; error: string }

export function parseConfirmedPrice(raw: unknown): PriceParse {
  const text = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim().replace(/[,\s]/g, '') : ''
  if (text === '') return { ok: false, error: 'Escribe el precio nuevo.' }
  if (!/^-?\d+(\.\d+)?$/.test(text)) return { ok: false, error: 'Escribe solo números.' }
  const price = Number(text)
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: 'El precio debe ser mayor a cero.' }
  if (price > MAX_CONFIRMED_PRICE) return { ok: false, error: 'El precio es demasiado alto.' }
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { ok: false, error: 'Usa máximo dos decimales.' }
  return { ok: true, price }
}
