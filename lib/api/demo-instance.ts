import { createDemoStore, type DemoStore } from './demo-store.ts'

// Una sola instancia del store demo para todas las funciones de lib/api/.
let store: DemoStore = createDemoStore()

export const demoStore = (): DemoStore => store

export function resetDemoStore(): void {
  store = createDemoStore()
}

// El origen de datos se decide solo aquí: al integrar el API se reemplaza la rama no-mock.
export function assertMockSource(): void {
  const source = process.env.NEXT_PUBLIC_DATA_SOURCE || 'mock'
  if (source !== 'mock') throw new Error(`NEXT_PUBLIC_DATA_SOURCE=${source} aún no está integrado`)
}
