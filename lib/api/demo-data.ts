import type { Asset, Listing, Source } from './types.ts'

export const DEMO_SOURCES: Source[] = [
  { id: 'src-broker-norte', name: 'Corredor Inmobiliario Norte', url: 'https://example.com/norte' },
  { id: 'src-portal', name: 'Portal Industrial MX', url: 'https://example.com/portal' },
  { id: 'src-owner', name: 'Propietario directo', url: 'https://example.com/propietario' },
]

function listing(l: Omit<Listing, 'confirmedAt' | 'confirmedBy'> & Partial<Listing>): Listing {
  return { confirmedAt: null, confirmedBy: null, ...l }
}

export function buildDemoAssets(): Asset[] {
  return [
    {
      id: 'a-nave-cuautitlan',
      type: 'INDUSTRIAL_WAREHOUSE',
      title: 'Nave industrial en Cuautitlán',
      zone: 'Cuautitlán Izcalli',
      corridor: 'Corredor Norte',
      areaM2: 4200,
      photoUrl: null,
      attributes: [
        { key: 'CLEAR_HEIGHT_M', label: 'Altura libre', state: 'PROVIDED', value: 10 },
        { key: 'LOADING_DOCKS', label: 'Andenes', state: 'PROVIDED', value: 6 },
        { key: 'POWER_KVA', label: 'Potencia', state: 'TO_CONFIRM', value: null },
        { key: 'RAIL_ACCESS', label: 'Acceso a ferrocarril', state: 'NOT_PROVIDED', value: null },
      ],
      // Misma propiedad, dos publicaciones con precio distinto.
      listings: [
        listing({
          id: 'l-nave-cuautitlan-1', assetId: 'a-nave-cuautitlan', sourceId: 'src-broker-norte',
          operation: 'RENT', price: 210000, currency: 'MXN', version: 1,
          status: 'AVAILABLE', updatedAt: '2026-11-10T12:00:00.000Z',
          confirmedAt: '2026-11-10T12:00:00.000Z', confirmedBy: 'Corredor Inmobiliario Norte',
        }),
        listing({
          id: 'l-nave-cuautitlan-2', assetId: 'a-nave-cuautitlan', sourceId: 'src-portal',
          operation: 'RENT', price: 235000, currency: 'MXN', version: 1,
          status: 'UNCONFIRMED', updatedAt: '2026-09-02T12:00:00.000Z',
        }),
      ],
    },
    {
      id: 'a-nave-tepotzotlan',
      type: 'INDUSTRIAL_WAREHOUSE',
      title: 'Nave industrial en Tepotzotlán',
      zone: 'Tepotzotlán',
      corridor: 'Corredor Norte',
      areaM2: 8500,
      photoUrl: null,
      attributes: [
        { key: 'CLEAR_HEIGHT_M', label: 'Altura libre', state: 'PROVIDED', value: 12 },
        { key: 'LOADING_DOCKS', label: 'Andenes', state: 'PROVIDED', value: 12 },
        { key: 'POWER_KVA', label: 'Potencia', state: 'PROVIDED', value: 1500 },
        { key: 'RAIL_ACCESS', label: 'Acceso a ferrocarril', state: 'PROVIDED', value: true },
      ],
      listings: [
        listing({
          id: 'l-nave-tepotzotlan-1', assetId: 'a-nave-tepotzotlan', sourceId: 'src-portal',
          operation: 'SALE', price: 98000000, currency: 'MXN', version: 2,
          status: 'AVAILABLE', updatedAt: '2026-10-28T12:00:00.000Z',
          confirmedAt: '2026-10-28T12:00:00.000Z', confirmedBy: 'Portal Industrial MX',
        }),
      ],
    },
    {
      id: 'a-nave-toluca',
      type: 'INDUSTRIAL_WAREHOUSE',
      title: 'Nave industrial en Lerma',
      zone: 'Lerma',
      corridor: 'Corredor Toluca',
      areaM2: null,
      photoUrl: null,
      attributes: [
        { key: 'CLEAR_HEIGHT_M', label: 'Altura libre', state: 'TO_CONFIRM', value: null },
        { key: 'LOADING_DOCKS', label: 'Andenes', state: 'NOT_PROVIDED', value: null },
      ],
      listings: [
        listing({
          id: 'l-nave-toluca-1', assetId: 'a-nave-toluca', sourceId: 'src-owner',
          operation: 'RENT', price: null, currency: 'MXN', version: 1,
          status: 'UNCONFIRMED', updatedAt: '2026-08-15T12:00:00.000Z',
        }),
      ],
    },
    {
      id: 'a-local-polanco',
      type: 'RETAIL',
      title: 'Local comercial en Polanco',
      zone: 'Polanco',
      corridor: 'Corredor Centro',
      areaM2: 180,
      photoUrl: null,
      attributes: [
        { key: 'PARKING_SPACES', label: 'Estacionamientos', state: 'PROVIDED', value: 3 },
        { key: 'ZONING', label: 'Uso de suelo', state: 'TO_CONFIRM', value: null },
      ],
      listings: [
        listing({
          id: 'l-local-polanco-1', assetId: 'a-local-polanco', sourceId: 'src-broker-norte',
          operation: 'RENT', price: 95000, currency: 'MXN', version: 1,
          status: 'AVAILABLE', updatedAt: '2026-11-18T12:00:00.000Z',
          confirmedAt: '2026-11-18T12:00:00.000Z', confirmedBy: 'Corredor Inmobiliario Norte',
        }),
      ],
    },
    {
      id: 'a-terreno-queretaro',
      type: 'LAND',
      title: 'Terreno industrial en Pedro Escobedo',
      zone: 'Pedro Escobedo',
      corridor: 'Corredor Bajío',
      areaM2: 25000,
      photoUrl: null,
      attributes: [
        { key: 'ZONING', label: 'Uso de suelo', state: 'PROVIDED', value: 'Industrial' },
        { key: 'POWER_KVA', label: 'Potencia', state: 'NOT_PROVIDED', value: null },
      ],
      listings: [
        listing({
          id: 'l-terreno-queretaro-1', assetId: 'a-terreno-queretaro', sourceId: 'src-owner',
          operation: 'SALE', price: 37500000, currency: 'MXN', version: 1,
          status: 'AVAILABLE', updatedAt: '2026-11-01T12:00:00.000Z',
          confirmedAt: '2026-11-01T12:00:00.000Z', confirmedBy: 'Propietario directo',
        }),
      ],
    },
    {
      id: 'a-oficina-santa-fe',
      type: 'OFFICE',
      title: 'Oficina en Santa Fe',
      zone: 'Santa Fe',
      corridor: 'Corredor Poniente',
      areaM2: 320,
      photoUrl: null,
      attributes: [
        { key: 'PARKING_SPACES', label: 'Estacionamientos', state: 'PROVIDED', value: 8 },
      ],
      listings: [
        listing({
          id: 'l-oficina-santa-fe-1', assetId: 'a-oficina-santa-fe', sourceId: 'src-portal',
          operation: 'RENT', price: 128000, currency: 'MXN', version: 1,
          status: 'UNCONFIRMED', updatedAt: '2026-10-05T12:00:00.000Z',
        }),
      ],
    },
  ]
}

export interface ConfirmationToken {
  token: string
  listingId: string
  expiresAt: string
  used: boolean
}

export function buildDemoTokens(): ConfirmationToken[] {
  return [
    { token: 'demo-valido', listingId: 'l-nave-cuautitlan-2', expiresAt: '2099-01-01T00:00:00.000Z', used: false },
    { token: 'demo-usado', listingId: 'l-local-polanco-1', expiresAt: '2099-01-01T00:00:00.000Z', used: true },
    { token: 'demo-vencido', listingId: 'l-oficina-santa-fe-1', expiresAt: '2026-01-01T00:00:00.000Z', used: false },
  ]
}
