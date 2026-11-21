<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->


# Plataforma Inmobiliaria Industrial, Comercial y Terrenos — Web

> Product spec: `prd.md`. Migration plan: `docs/update-plan.md`. The old referral/commission model is **deprecated**.

## Related Repos
- API: github.com/you/realestate-api (port 3001)
- This repo: github.com/you/realestate-web (port 3000)

## Stack
- Next.js 14+ with App Router
- TypeScript (strict mode)
- Tailwind CSS
- TanStack Query v5 for server state
- Axios for API calls
- React Hook Form + Zod for forms and validation

## Project Structure
src/
├── app/                    # Next.js App Router pages
│   ├── (auth)/             # login, register
│   ├── (main)/             # main layout with nav
│   │   ├── properties/     # list, detail, create
│   │   ├── dashboard/      # user dashboard
│   │   └── admin/          # admin panel
├── components/
│   ├── ui/                 # pure UI primitives (Button, Input, Badge, Modal)
│   └── features/           # domain components (PropertyCard, LeadTable, etc.)
├── lib/
│   ├── api/                # axios instance + endpoint functions
│   ├── hooks/              # custom TanStack Query hooks
│   └── utils/              # formatters, helpers
├── types/                  # TypeScript types mirroring API DTOs
└── store/                  # auth state (Zustand or Context)

## API Communication
- Axios base URL from NEXT_PUBLIC_API_URL env variable
- All API calls live in `src/lib/api/` — never call axios directly in components
- One file per domain: properties.api.ts, leads.api.ts, auth.api.ts, etc.
- TanStack Query hooks live in `src/lib/hooks/` — one file per domain

Example pattern:
// src/lib/api/properties.api.ts
export const getProperties = () => axios.get('/properties').then(r => r.data)

// src/lib/hooks/useProperties.ts
export const useProperties = () => useQuery({ queryKey: ['properties'], queryFn: getProperties })

## Auth
- JWT token stored in httpOnly cookie (not localStorage)
- Auth state managed in a Context or Zustand store
- Protected routes use a middleware.ts file at the root
- After login, decode JWT to get role and store in auth context
- Roles: SEEKER, CORPORATE, BROKER, OWNER, OPERATOR, ADMIN

## Naming Conventions
- Files: kebab-case (property-card.tsx)
- Components: PascalCase (PropertyCard)
- Hooks: camelCase prefixed with 'use' (useProperties)
- API functions: camelCase verb+noun (getProperties, createLead)
- Types: PascalCase, no 'I' prefix (Property, Lead, Deal)

## TypeScript Types
Mirror the API entities exactly. Keep in `src/types/`:
- User, Asset, Listing, Source, Requirement, Match, Lead, Shortlist, AvailabilityEvent
- Enums: UserRole, AssetType, OperationType, ListingStatus, AvailabilityStatus, RequirementStatus, LeadStatus, MatchVerdict, RejectReason
- Attribute values carry status: PROVIDED | NOT_PROVIDED | TO_CONFIRM
- Never use `any`

## Forms
- Always use React Hook Form + Zod schema validation
- Zod schemas live next to the form component or in a `schemas/` subfolder
- Show inline field errors, not just toast errors

## Product Rules (UI side)
- Browsing, results and property pages never require an account. Ask for data only on: save alert, get comparison, request visit/contact
- Every card and property page shows source + last update + availability status (never "verified/available" without date)
- Missing attributes render as "Por confirmar" / "No proporcionado" — never blank, "null" or "campo faltante"
- Matches show "Cumple X de Y criterios obligatorios" + what is unknown/unmet — never an unexplained %
- Requirement flow: 8 steps, one question per block, visible progress, always allow "Todavía no lo sé", explain why personal data is asked
- One dominant CTA per property page
- Third-party images only when licensed; otherwise link to the source
- Public UI language: propiedad, publicación, requerimiento, coincidencia. Avoid: activo, ID de publicación
- Instrument the PRD §10 events (search_submitted, property_viewed, requirement_started, ...) from day one
- Referral `?ref=` logic is REMOVED — do not implement

## Design Tokens (preliminary, validate contrast)
- forest #315C43 (headings, nav, primary CTA) · lime #A6CE39 (accents, never small text) · ivory #F3F0E7 (backgrounds)
- sand #D6B98C (secondary accents) · ink #24332B (body text) · gray #68756D (secondary text)
- Font: Inter or Source Sans 3. Lists first on mobile, map secondary. Status never communicated by color alone

## UI Conventions
- Tailwind only — no inline styles, no CSS modules
- Mobile-first responsive design
- Loading states: use TanStack Query's `isLoading` + skeleton components
- Error states: always handle, never silently fail
- Empty states: always show a message, never a blank section

## Role-Based UI
- SEEKER: saved searches, alerts, favorites, own requirements, contact requests
- CORPORATE: private requirements, matches with verdict, comparable shortlist
- BROKER / OWNER: assigned leads, confirm availability, CSV import with preview
- OPERATOR / ADMIN: backoffice queues (sources, duplicates, import errors, confirmations, reports, withdrawals)
- Hide UI elements based on role — but API enforces the real rules

## Do NOT
- Use `any` type
- Call axios directly in components or pages
- Store JWT in localStorage (XSS risk)
- Put business logic in components (belongs in hooks or api layer)
- Hardcode the API URL — always use NEXT_PUBLIC_API_URL
- Skip loading and error states in TanStack Query usage
<!-- ghosty-dev:agents -->
## Bitácora (ghosty-dev)

Este repo usa **ghosty-dev**: las tareas son issues de GitHub con etiqueta `ghosty-dev:*` y se cierran con
evidencia. No uses listas TODO en markdown para llevar el trabajo.

1. **El trabajo vive en la bitácora, no en la sesión.** Empieza con `ghosty-dev ready --json`, toma uno con
   `ghosty-dev claim <n>` y trabaja sólo en su worktree (`../<repo>-<n>`, rama `ghosty-dev/<n>-…`).
2. **Se revisa la evidencia, no el código.** Con el CI en verde, otro agente con contexto limpio revisa el PR
   (subagente `ghosty-dev-revisor`, o `ghosty-dev review <n>` en otra sesión); tú no te calificas. Con la revisión
   en 0 hallazgos abiertos: `ghosty-dev evidence <n> --file evidencia.md`
   (secciones «Qué se hizo», «Verificación» con comandos `$ …` y su salida real, «CI» con resultado y liga,
   «Preview», «Criterios de aceptación» marcados). El PR lleva `Closes #<n>`; sin revisión del commit actual y sin
   evidencia, el check `ghosty-dev/evidencia` no deja mergear. Nunca cierres un issue sin evidencia.
3. **Se espera por evento, no se sondea.** Con el PR abierto: `ghosty-dev wait <n> --watch` espera al CI en una sola llamada (tope 5 min); si tarda más, toma otro pendiente o termina.
   `ghosty-dev ready` te lo vuelve a ofrecer cuando el CI resuelva.

Un solo escritor por pendiente. Lo que la persona pida y lo que descubras va a un pendiente nuevo
(`ghosty-dev add "título" --goal … --criteria …`), y si te bloquea: `ghosty-dev block <n> --by <m>`. La persona (el Clerk) lee la evidencia y
decide el merge. Los identificadores van siempre en inglés (variables, funciones, llaves, archivos); en
español sólo comentarios, mensajes y nombres de pruebas. Especificación: `SPEC.md` del paquete ghosty-dev.
<!-- /ghosty-dev:agents -->
