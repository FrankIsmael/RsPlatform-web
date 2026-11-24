import { createDemoStore, type DemoStore } from './demo-store.ts'

// Una sola instancia del store demo para todas las funciones de lib/api/.
let store: DemoStore = createDemoStore()

export const demoStore = (): DemoStore => store

export function resetDemoStore(): void {
  store = createDemoStore()
}

// El origen de datos se decide solo aquí. `api` ya es válido (usa lib/api/http.ts); cada
// dominio lo irá cableando en su pendiente, mientras tanto sigue sirviendo la capa demo.
export function dataSource(): 'mock' | 'api' {
  const source = process.env.NEXT_PUBLIC_DATA_SOURCE || 'mock'
  if (source !== 'mock' && source !== 'api') throw new Error(`NEXT_PUBLIC_DATA_SOURCE=${source} no es válido (mock | api)`)
  return source
}

export function assertMockSource(): void {
  dataSource()
}
