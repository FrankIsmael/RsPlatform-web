// Keys compartidas entre el prefetch del servidor y los hooks del cliente: deben coincidir para hidratar.
export const assetKey = (id: string) => ['asset', id] as const
export const SOURCES_KEY = ['sources'] as const
