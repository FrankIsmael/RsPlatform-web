// Fábrica central de query keys: servidor y hooks leen y invalidan la misma llave.
// Cada dominio cuelga de una raíz (`all`) para invalidar por prefijo.

type Primitive = string | number | boolean

// Filtros equivalentes (otro orden, undefined, texto vacío o con espacios) producen la misma key.
export function normalizeFilters(filters: object = {}): Record<string, Primitive> {
  const entries = Object.entries(filters as Record<string, unknown>).flatMap(([name, value]): [string, Primitive][] => {
    if (typeof value === 'string') return value.trim() === '' ? [] : [[name, value.trim()]]
    if (typeof value === 'number' || typeof value === 'boolean') return [[name, value]]
    return []
  })
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}

export const sessionKeys = {
  current: ['session'] as const,
}

export const assetKeys = {
  all: ['assets'] as const,
  lists: () => [...assetKeys.all, 'list'] as const,
  list: (filters: object = {}) => [...assetKeys.lists(), normalizeFilters(filters)] as const,
  details: () => [...assetKeys.all, 'detail'] as const,
  detail: (id: string) => [...assetKeys.details(), id] as const,
}

export const sourceKeys = {
  all: ['sources'] as const,
  list: () => [...sourceKeys.all, 'list'] as const,
}

export const corridorKeys = {
  all: ['corridors'] as const,
  list: () => [...corridorKeys.all, 'list'] as const,
}

export const requirementKeys = {
  all: ['requirements'] as const,
  mine: () => [...requirementKeys.all, 'mine'] as const,
  matches: (requirementId: string | null) => [...requirementKeys.all, 'matches', requirementId] as const,
}

export const confirmationKeys = {
  all: ['confirmation'] as const,
  detail: (token: string) => [...confirmationKeys.all, token] as const,
}

export const panelKeys = {
  all: ['panel'] as const,
  profile: () => [...panelKeys.all, 'profile'] as const,
  listings: () => [...panelKeys.all, 'listings'] as const,
  leads: () => [...panelKeys.all, 'leads'] as const,
  importSources: (userId: string | undefined, isStaff: boolean) => [...panelKeys.all, 'import-sources', userId, isStaff] as const,
}

export const backofficeKeys = {
  all: ['backoffice'] as const,
  operator: () => [...backofficeKeys.all, 'operator'] as const,
  sources: () => [...backofficeKeys.all, 'sources'] as const,
  publications: () => [...backofficeKeys.all, 'publications'] as const,
  publicationsPage: (offset: number) => [...backofficeKeys.publications(), offset] as const,
  duplicates: () => [...backofficeKeys.all, 'duplicates'] as const,
  ops: (queue: string) => [...backofficeKeys.all, 'ops', queue] as const,
}

export const savedSearchKeys = {
  all: ['saved-searches'] as const,
}

export const userKeys = {
  all: ['users'] as const,
  searches: () => [...userKeys.all, 'search'] as const,
  search: (email: string) => [...userKeys.searches(), email] as const,
}
