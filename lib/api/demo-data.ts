import type { Asset, DuplicateCase, Lead, Listing, OpsCase, PanelProfile, Source } from './types.ts'

export const DEMO_SOURCES: Source[] = [
  {
    id: 'src-broker-norte', name: 'Corredor Inmobiliario Norte', url: 'https://example.com/norte',
    status: 'APPROVED', permission: 'LICENSED', reviewedAt: '2026-10-01T12:00:00.000Z',
  },
  {
    id: 'src-portal', name: 'Portal Industrial MX', url: 'https://example.com/portal',
    status: 'APPROVED', permission: 'LINK_ONLY', reviewedAt: '2026-09-15T12:00:00.000Z',
  },
  {
    id: 'src-owner', name: 'Propietario directo', url: 'https://example.com/propietario',
    status: 'APPROVED', permission: 'LICENSED', reviewedAt: '2026-10-20T12:00:00.000Z',
  },
  // En revisión: sus publicaciones no salen en el listado público hasta que un operador la apruebe.
  {
    id: 'src-bajio-nuevo', name: 'Bienes Raíces Bajío (nueva)', url: 'https://example.com/bajio',
    status: 'IN_REVIEW', permission: 'UNDECLARED', reviewedAt: null,
  },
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

// Propiedades extra para el backoffice demo (#31): una de fuente en revisión y un posible duplicado.
export function buildBackofficeAssets(): Asset[] {
  return [
    {
      id: 'a-local-leon',
      type: 'RETAIL',
      title: 'Local comercial en León',
      zone: 'León',
      corridor: 'Corredor Bajío',
      areaM2: 240,
      photoUrl: null,
      attributes: [{ key: 'PARKING_SPACES', label: 'Estacionamientos', state: 'TO_CONFIRM', value: null }],
      listings: [
        listing({
          id: 'l-local-leon-1', assetId: 'a-local-leon', sourceId: 'src-bajio-nuevo',
          operation: 'RENT', price: 60000, currency: 'MXN', version: 1,
          status: 'UNCONFIRMED', updatedAt: '2026-11-19T12:00:00.000Z',
        }),
      ],
    },
    {
      id: 'a-oficina-santa-fe-b',
      type: 'OFFICE',
      title: 'Oficina corporativa Santa Fe',
      zone: 'Santa Fe',
      corridor: 'Corredor Poniente',
      areaM2: 315,
      photoUrl: null,
      attributes: [{ key: 'PARKING_SPACES', label: 'Estacionamientos', state: 'PROVIDED', value: 8 }],
      listings: [
        listing({
          id: 'l-oficina-santa-fe-b-1', assetId: 'a-oficina-santa-fe-b', sourceId: 'src-broker-norte',
          operation: 'RENT', price: 125000, currency: 'MXN', version: 1,
          status: 'AVAILABLE', updatedAt: '2026-11-16T12:00:00.000Z',
          confirmedAt: '2026-11-16T12:00:00.000Z', confirmedBy: 'Corredor Inmobiliario Norte',
        }),
      ],
    },
  ]
}

export function buildDemoDuplicates(): DuplicateCase[] {
  return [
    {
      id: 'dup-1', listingAId: 'l-oficina-santa-fe-1', listingBId: 'l-oficina-santa-fe-b-1',
      reason: 'Misma zona, superficie parecida (320 vs 315 m²) y mismos estacionamientos.',
      verdict: null, decidedAt: null, decidedBy: null,
    },
    {
      id: 'dup-2', listingAId: 'l-nave-tepotzotlan-1', listingBId: 'l-nave-cuautitlan-1',
      reason: 'Mismo corredor y tipo; títulos parecidos.',
      verdict: null, decidedAt: null, decidedBy: null,
    },
  ]
}

export function buildDemoOpsCases(): OpsCase[] {
  const base = { decidedAt: null, decidedBy: null, listingId: null, leadId: null }
  return [
    {
      ...base, id: 'ops-import-1', queue: 'IMPORT_ERRORS', status: 'OPEN', createdAt: '2026-11-20T09:00:00.000Z',
      title: 'Fila 5 del CSV de Corredor Inmobiliario Norte',
      detail: 'Precio no es un número: «precio a tratar».',
    },
    {
      ...base, id: 'ops-import-2', queue: 'IMPORT_ERRORS', status: 'OPEN', createdAt: '2026-11-20T09:00:00.000Z',
      title: 'Fila 8 del CSV de Corredor Inmobiliario Norte',
      detail: 'Operación desconocida «arrendamiento» y moneda «EUR».',
    },
    {
      ...base, id: 'ops-confirm-1', queue: 'CONFIRMATIONS', status: 'PENDING', createdAt: '2026-11-05T12:00:00.000Z',
      listingId: 'l-oficina-santa-fe-1',
      title: 'Oficina en Santa Fe — Portal Industrial MX',
      detail: 'Se pidió confirmar disponibilidad hace más de 14 días y no hay respuesta.',
    },
    {
      ...base, id: 'ops-confirm-2', queue: 'CONFIRMATIONS', status: 'PENDING', createdAt: '2026-11-10T12:00:00.000Z',
      listingId: 'l-nave-toluca-1',
      title: 'Nave industrial en Lerma — Propietario directo',
      detail: 'Sin confirmación desde agosto.',
    },
    {
      ...base, id: 'ops-confirm-3', queue: 'CONFIRMATIONS', status: 'PENDING', createdAt: '2026-11-12T12:00:00.000Z',
      listingId: 'l-nave-cuautitlan-1',
      title: 'Nave industrial en Cuautitlán — Corredor Inmobiliario Norte',
      detail: 'Enlace vigente. Es el mismo que aparece en Mis publicaciones del panel.',
    },
    {
      ...base, id: 'ops-confirm-4', queue: 'CONFIRMATIONS', status: 'PENDING', createdAt: '2026-11-18T12:00:00.000Z',
      listingId: 'l-local-polanco-1',
      title: 'Local comercial en Polanco — enlace ya usado',
      detail: 'Ejemplo de token que ya se usó. Abrirlo no cambia la publicación.',
    },
    {
      ...base, id: 'ops-lead-1', queue: 'LEADS', status: 'PENDING', createdAt: '2026-11-14T11:00:00.000Z',
      leadId: 'lead-4', listingId: 'l-terreno-queretaro-1',
      title: 'Grupo Bajío — Terreno industrial en Pedro Escobedo',
      detail: 'Contacto por formulario; falta validar que el canal es real antes de asignarlo.',
    },
    {
      ...base, id: 'ops-report-1', queue: 'REPORTS', status: 'OPEN', createdAt: '2026-11-18T15:00:00.000Z',
      listingId: 'l-nave-cuautitlan-2',
      title: 'Reporte: precio desactualizado',
      detail: 'Una persona reporta que la nave en Cuautitlán ya no se renta a ese precio.',
    },
    {
      ...base, id: 'ops-withdraw-1', queue: 'WITHDRAWALS', status: 'PENDING', createdAt: '2026-11-21T10:00:00.000Z',
      listingId: 'l-terreno-queretaro-1',
      title: 'Retiro pedido por Propietario directo',
      detail: 'El propietario pide retirar el terreno porque ya está en negociación exclusiva.',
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
    { token: 'demo-panel', listingId: 'l-nave-cuautitlan-1', expiresAt: '2099-01-01T00:00:00.000Z', used: false },
    { token: 'demo-usado', listingId: 'l-local-polanco-1', expiresAt: '2099-01-01T00:00:00.000Z', used: true },
    { token: 'demo-vencido', listingId: 'l-oficina-santa-fe-1', expiresAt: '2026-01-01T00:00:00.000Z', used: false },
  ]
}

// Perfil de ejemplo del panel demo (#30): un broker con publicaciones y leads propios.
export const DEMO_PANEL_PROFILE: PanelProfile = {
  id: 'u-broker-norte',
  name: 'Corredor Inmobiliario Norte',
  role: 'BROKER',
  sourceId: 'src-broker-norte',
}

export function buildDemoLeads(): Lead[] {
  return [
    {
      id: 'lead-1', name: 'Laura Méndez', channel: 'laura@example.com',
      assetId: 'a-nave-cuautitlan', listingId: 'l-nave-cuautitlan-1', origin: 'CONTACT', stage: 'NEW',
      listingVersion: 1, createdAt: '2026-11-15T16:00:00.000Z', stageUpdatedAt: '2026-11-15T16:00:00.000Z',
    },
    {
      id: 'lead-2', name: 'Logística Tula SA', channel: '+52 55 0000 0000',
      assetId: 'a-local-polanco', listingId: 'l-local-polanco-1', origin: 'REQUIREMENT_MATCH', stage: 'CONTACTED',
      listingVersion: 1, createdAt: '2026-11-12T10:30:00.000Z', stageUpdatedAt: '2026-11-13T09:00:00.000Z',
    },
    {
      id: 'lead-3', name: 'Andrés Ruiz', channel: '+52 55 1111 1111',
      assetId: 'a-nave-cuautitlan', listingId: 'l-nave-cuautitlan-1', origin: 'WHATSAPP', stage: 'VISIT',
      listingVersion: 1, createdAt: '2026-11-08T18:00:00.000Z', stageUpdatedAt: '2026-11-10T12:00:00.000Z',
    },
    // De otra fuente: no debe salir en el panel del broker de ejemplo.
    {
      id: 'lead-4', name: 'Grupo Bajío', channel: 'contacto@example.com',
      assetId: 'a-terreno-queretaro', listingId: 'l-terreno-queretaro-1', origin: 'CONTACT', stage: 'NEW',
      listingVersion: 1, createdAt: '2026-11-14T11:00:00.000Z', stageUpdatedAt: '2026-11-14T11:00:00.000Z',
      review: 'PENDING', reviewedAt: null,
    },
  ]
}

// CSV de ejemplo para probar la importación: filas válidas, con errores y una residencial que se descarta.
export const DEMO_IMPORT_CSV = [
  'titulo,tipo,operacion,zona,corredor,m2,precio,moneda',
  'Nave en Huehuetoca,nave,renta,Huehuetoca,Corredor Norte,3800,180000,MXN',
  'Bodega en Tultitlán,nave,venta,Tultitlán,Corredor Norte,,52000000,MXN',
  'Casa en Satélite,residencial,venta,Ciudad Satélite,Corredor Norte,240,7800000,MXN',
  'Local en Lindavista,local,renta,Lindavista,Corredor Centro,120,precio a tratar,MXN',
  ',terreno,venta,Zumpango,Corredor Norte,12000,,MXN',
  '"Oficina en Insurgentes, piso 4",oficina,renta,Del Valle,Corredor Centro,210,85000,USD',
  'Nave en Tlalnepantla,nave,arrendamiento,Tlalnepantla,Corredor Norte,-50,,EUR',
].join('\n')
