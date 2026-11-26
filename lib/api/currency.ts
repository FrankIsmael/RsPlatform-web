import type { Currency } from './types.ts'

const CURRENCIES: readonly Currency[] = ['MXN', 'USD']

// Una moneda ausente o desconocida queda en null: nunca se asume MXN.
export const toCurrency = (raw: unknown): Currency | null => CURRENCIES.find((c) => c === raw) ?? null
