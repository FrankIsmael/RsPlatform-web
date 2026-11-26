import type { Operation } from './types.ts'

const OPERATIONS: readonly Operation[] = ['SALE', 'RENT', 'BTS', 'SUBLEASE']

// Una operación desconocida queda en null: nunca se asume venta ni renta.
export const toOperation = (raw: unknown): Operation | null => OPERATIONS.find((o) => o === raw) ?? null
