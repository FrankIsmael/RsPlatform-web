# Plan de actualización — RsPlatform (api + web) al nuevo PRD

> Objetivo: migrar ambos repos del modelo «Community / Referrals + Comisiones» al PRD de plataforma industrial/comercial/terrenos (`prd.md`).
> Sin fechas: se estiman por bloque. Cada bloque termina con demo y criterio de aceptación.
>
> **Fuente de verdad: el Planteamiento** (ver `prd.md`). Este plan fue la ruta de migración; si choca con el Planteamiento, manda el Planteamiento.

## Prioridad actual (2026-11-25)

Los bloques A–D ya tienen casi todo lo de base (esquema, auth, fuentes, importador, catálogo, leads, confirmación en un clic, backoffice y panel contra el API real). Lo que falta se prioriza solo con la lista «se construye primero» del PRD §5:

| Prioridad | Qué | Pendientes |
|---|---|---|
| Catálogo (§5 paso 1) | Decisión de duplicados (solo propone; decide un operador) | api #68 |
| 1 | Búsqueda y ficha (§5 paso 3) | api #49, #57, #58, #67 · web #6, #7 |
| 2 | Requerimiento y su registro privado (paso 4) | api #11, #60, #61 · web #8 |
| 3 | Matching por reglas con explicación y veredicto (paso 5) | api #12, #62, #63 · web #11 |
| 4 | Lead con estados y confirmación en un clic (paso 6) | web #9 · api #66, #76 |
| 5 | Eventos y 5 cifras semanales | api #17, #72, #73 · web #14 |
| 6 | Producción y aceptación | api #40, #41 · web #58 |
| Bloqueos no-código | Decisiones y legal | api #19 (decisiones #5 y #7), #20, #48 · web #57 |

**Seguimiento (épica MVP):** api #21.

**No es prioridad para el MVP:** IA asistiva (api #22, #77, #78, #79, #80 · web #15, #56), WhatsApp y alertas (api #74, #75 · web #55), rendimiento a 5k activos (api #59), SSR/SEO (web #99, #100, #101, #102), mapa (web #53), filtros por tipo (web #52, bloqueado por decisión #7), medición de dedup (api #69). Fase 2 (Liquidez) si hay espacio: lista corta (api #64 · web #54), correo (api #18), auditoría y colas de demanda (api #70, #71).

## 0. Estado actual (auditoría 2026-11-20)

| Repo | Existe | Se conserva | Se elimina / reemplaza |
|---|---|---|---|
| **api** (NestJS 11, Prisma 7, Postgres, EB deploy en push a `main`) | `auth` (register/login JWT), `users`, `prisma`, guards `JwtAuthGuard`/`RolesGuard`, decoradores, 2 migraciones | Auth, guards, PrismaService, CI/deploy | Enum `Role`, modelos `Property`, `Referral`, `Deal`, `Commission`; `referral_code` en `User`; env `COMMISSION_RATE`/`PLATFORM_SHARE` |
| **web** (Next 16.2, React 19, Tailwind 4, TanStack Query, RHF + Zod) | Landing (hero, how-it-works, benefits, trust, final-cta, navbar, footer), login, register, dashboard vacío, `lib/api/auth.api.ts` | Auth pages, providers, estructura `app/` | Copy de landing («Community Real Estate», referrals, comisiones), lógica `?ref=`, tipos/roles REFERRER |

Ningún módulo de dominio (properties/leads/referrals) está implementado aún → la migración es **barata ahora**; no hay datos productivos que migrar (confirmar). **[?]**

---

## Bloque A — Documentación (este PR)

- [x] `prd.md` reemplazado en ambos repos.
- [x] `AGENTS.md` (api/web): reglas de negocio, roles, entidades, tipos.
- [x] `docs/update-plan.md` (este archivo).
- [x] README del api: reemplazar boilerplate de Nest.

## Bloque B — Esquema de datos (api)

Migración nueva `prisma migrate dev --name pivot_cre_catalog` (DB vacía → se puede hacer *reset*; si hay datos, plan de migración aparte).

**Habilitar PostGIS** (`CREATE EXTENSION postgis` vía migración SQL editada con `--create-only`; Prisma usa `Unsupported("geography(Point,4326)")`).

```prisma
enum Role { SEEKER CORPORATE BROKER OWNER OPERATOR ADMIN }
enum AssetType { INDUSTRIAL COMMERCIAL LAND OFFICE }
enum OperationType { RENT SALE BTS SUBLEASE }
enum SourceChannel { API_FEED PARTNER DIRECT_SUBMISSION ASSISTED_IMPORT OPEN_DATA CRAWLER }
enum SourceStatus { IN_REVIEW APPROVED PAUSED BLOCKED RETIRED }
enum ListingStatus { DETECTED INGESTED VALIDATED PUBLISHABLE IN_REVIEW UPDATED EXPIRED WITHDRAWN }
enum AvailabilityStatus { UNCONFIRMED REPORTED CONFIRMED_BY_ADVERTISER ON_OFFER_RESERVED LEASED_SOLD UNKNOWN }
enum RequirementStatus { DRAFT CAPTURED QUALIFYING ACTIVE MATCHED VISITS_NEGOTIATION CLOSED CANCELLED }
enum LeadStatus { NEW CONTACTED QUALIFIED VISIT PROPOSAL NEGOTIATION WON LOST NOT_VIABLE }
enum MatchVerdict { PENDING ACCEPTED REJECTED }
enum RejectReason { PRICE ZONE SIZE MISSING_ATTRIBUTE NO_LONGER_SEARCHING WRONG_DATA OTHER }
enum DuplicateDecision { PENDING SAME_ASSET DIFFERENT }

model User          { id, email (unique), password?, name?, phone?, role, organization_id?, timestamps }
model Organization  { id, name, kind (BROKERAGE|COMPANY|DEVELOPER) }   // empresa / broker

model Source {
  id, name, channel, status, contact, integration_type,
  terms_url?, robots_status?, allowed_paths String[], frequency?, rate_limits?,
  allowed_fields String[], allowed_media Boolean, withdrawal_process?,
  reviewed_at?, reviewed_by_id?, notes?, timestamps
}
model IngestionJob  { id, source_id, file_key?, status, rows_total, rows_ok, rows_error, errors Json, started_at, finished_at }

model Asset {        // inmueble físico
  id, type AssetType, title, address_approx?, corridor?, city, state,
  location Unsupported("geography(Point,4326)")?,
  land_m2?, built_m2?, rentable_m2?,
  attributes Json            // por tipo: { key: { value, status: PROVIDED|NOT_PROVIDED|TO_CONFIRM, source_id } }
  availability AvailabilityStatus @default(UNCONFIRMED),
  last_confirmed_at?, last_confirmed_by_id?, timestamps
  @@index([type, corridor])
}
model Listing {      // publicación
  id, asset_id?, source_id, external_id?, external_url?, publisher_name?, broker_id?,
  operation OperationType, price Decimal?, currency, maintenance Decimal?,
  raw_ref?, status ListingStatus, version Int @default(1),
  captured_at, updated_at_source?, withdrawn_at?, timestamps
  @@unique([source_id, external_id])
}
model ListingVersion { id, listing_id, version, snapshot Json, changed_fields String[], created_at }
model AvailabilityEvent { id, asset_id, listing_id?, status, actor_id?, channel (LINK|PHONE|WHATSAPP|PANEL), evidence?, created_at }
model DuplicateCandidate { id, listing_a_id, listing_b_id, score Float, signals Json, decision, decided_by_id?, decided_at? }

model Requirement {
  id, owner_user_id?, organization_id?, status, is_private Boolean @default(true),
  asset_type AssetType?, operation OperationType?, zone Json, min_m2?, max_m2?,
  budget_min?, budget_max?, budget_flexible?, musts Json, nice_to_have Json,
  needed_by?, contact_channel?, consent_at?, timestamps
}
model RequirementAccessLog { id, requirement_id, user_id, action, created_at }
model Match {
  id, requirement_id, asset_id, listing_id?, musts_met Int, musts_total Int,
  explanation Json, verdict, reject_reason?, rejected_note?, created_at
  @@unique([requirement_id, asset_id])
}
model Shortlist { id, requirement_id, asset_ids String[], share_token?, created_at }

model Lead {
  id, status, origin_action (CONTACT|VISIT|REQUIREMENT|MATCH|WHATSAPP|SHARE_LINK),
  asset_id?, listing_id?, listing_version?, requirement_id?, source_id?,
  contact_name, contact_email?, contact_phone?, channel, purpose, consent_at,
  assigned_to_id?, closed_amount Decimal?, closed_at?, timestamps
  // origen inmutable: origin_*, listing_version, source_id, created_at
}
model LeadEvent { id, lead_id, from_status?, to_status, actor_id, note?, created_at }
model SavedSearch { id, user_id, query Json, alert_channel?, alert_frequency?, active }
model ErrorReport  { id, asset_id, listing_id?, reporter_contact?, message, status }
model WithdrawalRequest { id, listing_id, requester, reason, status, resolved_at? }
model ConfirmationToken { id, asset_id, listing_id?, recipient, token_hash, expires_at, used_at? }
model AnalyticsEvent { id, name, user_id?, anon_id?, props Json, created_at }   // eventos §10 del PRD
```

Aceptación: migración aplica limpia; `pnpm prisma:generate` ok; tests de dominio verdes.

## Bloque C — Módulos API (orden PRD §5)

| # | Módulo Nest | Endpoints clave | Tests obligatorios |
|---|---|---|---|
| C1 | `users` / `auth` (ajuste) | `register` con rol SEEKER por defecto; `OPERATOR`/`ADMIN` solo por admin; quitar `referral_code` | Rol default, no exponer password |
| C2 | `sources` | CRUD (OPERATOR), transición de estados | Fuente no `APPROVED` → no publica |
| C3 | `ingestion` | `POST /ingestion/preview` (CSV/XLSX → filas + errores), `POST /ingestion/commit`; normalizadores (unidades, moneda, operación); **filtro residencial** | Residencial descartado; sin inferencias (faltante = NOT_PROVIDED) |
| C4 | `catalog` (assets + listings) | `GET /assets` (filtros por tipo, operación, corredor, m², precio, bbox/radio; orden), `GET /assets/:id` (con listings, procedencia, frescura), `POST /listings` (envío directo broker) | Solo listings PUBLISHABLE de fuentes APPROVED en público |
| C5 | `requirements` | `POST` (borrador/pasos parciales, sin cuenta + consentimiento), `PATCH`, `GET /me/requirements`; log de acceso | Privado por defecto; acceso registrado; nunca en endpoints públicos |
| C6 | `matching` | `POST /requirements/:id/matches/run`, `PATCH /matches/:id` (veredicto + motivo); motor por reglas con pesos en config | Must incumplido excluye/marca; explicación con confirmado/desconocido/no cumple |
| C7 | `leads` | `POST /leads` (público, con origen), `PATCH /leads/:id/status`, asignación (OPERATOR) | Origen inmutable; historial de eventos |
| C8 | `availability` | `POST /assets/:id/confirmations` (genera link firmado), `GET/POST /confirm/:token` (Sí / Ya no / Cambió precio) | Token de un uso, expira; actualiza frescura + historial |
| C9 | `dedup` | job que crea `DuplicateCandidate` (distancia geográfica, m², tipo, precio); `PATCH` decisión | Score alto pero dudoso → requiere humano |
| C10 | `backoffice` | colas: fuentes en revisión, duplicados, errores import, confirmaciones pendientes, reportes, retiros | Solo OPERATOR/ADMIN |
| C11 | `analytics` | `POST /events` (lista cerrada de nombres del PRD) | Rechaza nombres no listados |
| C12 | `notifications` | correo/WhatsApp vía proveedor (alertas, confirmaciones) | — (integración) |
| C13 | IA asistiva | **Fase posterior** (PRD §6.11): no entra al MVP | — |

Config: reemplazar `COMMISSION_RATE`/`PLATFORM_SHARE` por `MATCH_WEIGHTS`, `CONFIRMATION_TOKEN_TTL_HOURS`, `FRESHNESS_DAYS_{INDUSTRIAL,COMMERCIAL,LAND,OFFICE}` **[?]**, credenciales de mapas/correo/WhatsApp.

## Bloque D — Web

| # | Cambio | Rutas / archivos |
|---|---|---|
| D1 | Sistema visual: tokens de paleta del PRD §9 en `globals.css` (`@theme`), Inter/Source Sans 3; validar contraste AA | `app/globals.css`, `app/layout.tsx` |
| D2 | Landing nueva: «Encuentra el espacio que tu operación necesita», selector Renta/Compra + tipo, ubicación, CTA «Describe lo que necesitas». Quitar copy de comunidad/referrals/comisiones | `components/landing/*` |
| D3 | Capa API: instalar axios, `lib/api/{assets,requirements,leads,matches,sources,availability,events}.api.ts`, hooks TanStack | `lib/api`, `lib/hooks`, `types/` |
| D4 | Resultados: lista primero en móvil, mapa secundario, chips, filtros dinámicos por tipo, tarjeta con fuente + última actualización | `app/(main)/buscar/page.tsx` |
| D5 | Ficha: precio/ubicación, disponibilidad con fecha + semáforo, atributos agrupados con «Por confirmar», fuente/atribución, reportar error, un CTA, liga compartible | `app/(main)/propiedad/[id]/page.tsx` |
| D6 | Requerimiento en 8 pasos (RHF + Zod por paso, «Todavía no lo sé», progreso, privacidad); sin cuenta | `app/(main)/requerimiento/*` |
| D7 | Contacto/visita → lead con `origin_action`; eliminar lógica `?ref=`/sessionStorage | componentes de ficha |
| D8 | Cuenta buscador / empresa (recortado): mis requerimientos, coincidencias con explicación y veredicto, lista corta comparable | `app/(main)/cuenta/*` |
| D9 | Broker/propietario (recortado): leads asignados, confirmar disponibilidad, importar CSV con vista previa | `app/(main)/panel/*` |
| D10 | Backoffice OPERATOR: colas del bloque C10 | `app/(main)/backoffice/*` |
| D11 | Página de confirmación pública `/confirmar/[token]` (sin cuenta, móvil) | `app/confirmar/[token]/page.tsx` |
| D12 | Aviso de privacidad (placeholder hasta revisión legal) + instrumentación de eventos | `app/privacidad`, `lib/analytics.ts` |
| D13 | Auth: JWT en cookie httpOnly + `proxy.ts`/middleware (leer docs Next 16), roles nuevos | `app/(auth)/*`, raíz |

Rutas públicas en español (lenguaje de la persona). **[P]**

## Bloque E — Operación y legal (no código, bloquea producción)

- Fichas de 2–3 fuentes piloto aprobadas (decisión #3).
- Revisión legal: términos de fuentes, aviso de privacidad, flujo de datos.
- Seed de inventario piloto real vía importador (no datos de ejemplo para aceptación).
- Definir decisiones #5, #7, #8 antes de C5/C7/C8 finales.

## Orden y dependencias

```
A ─► B ─► C1 ─► C2 ─► C3 ─► C4 ─┬─► D3 ─► D4/D5
                                ├─► C5 ─► D6
                                ├─► C7 ─► D7
                                └─► C8 ─► D11
D1 ─► D2 (independiente del api)
C6 + C9 + C10 ─► D8 / D9 / D10       (Fase 2 liquidez)
C11 desde el primer endpoint público; D12 en paralelo
```

Puertas: no se encienden fuentes reales ni se publica (D12) sin Bloque E. Programar más allá de C4/D5 sólo tras «seguir» de Fase 0 (PRD §13).

## Riesgos técnicos

- **Deploy automático**: `deploy-api.yml` despliega a Oracle Cloud en cada push a `main` (imagen + runner propio en la VM, corre migraciones) → trabajar en ramas.
- PostGIS en el Postgres de producción (verificar en cada cambio de proveedor).
- Prisma + `Unsupported` geography → consultas geo con `$queryRaw` tipado.
- Next 16: revisar `node_modules/next/dist/docs/` para middleware/proxy y caching antes de D13.
