# Plataforma Inmobiliaria Industrial, Comercial y Terrenos — Web

> Source of truth: the **Planteamiento** (internal plan), summarized in `prd.md`. If an issue, plan or this file contradicts it, the Planteamiento wins. Priorities: `docs/update-plan.md` («Prioridad actual»). The old referral/commission model is **deprecated**.

## MVP Priority
- Build only what serves the «se construye primero» list (PRD §5): search, results and property page with source and date → private step-by-step requirement → explained matches with verdict → contact/visit as a lead, and the `/confirmar/[token]` one-click page. Instrument PRD §10 events from day one.
- Acceptance is Tami's three tasks on a phone: find a warehouse by zone and m², create a full requirement, confirm availability from the one-click link.
- Not in the MVP: AI features, saved-search alerts (phase 2), SEO/indexing work, full role panels, native app, chat. Map is secondary to the list.
- A new feature needs a name, the pilot metric it moves and the manual work it replaces. If nobody can say which metric it moves, it is not a priority.

## Related Repos
- API: [RsPlatform-api](https://github.com/FrankIsmael/RsPlatform-api) (port 3001)
- This repo: [RsPlatform-web](https://github.com/FrankIsmael/RsPlatform-web) (port 3000)

## Stack
- Next.js 16 with App Router, React 19
- TypeScript (strict mode)
- Tailwind CSS 4
- TanStack Query v5 for server state
- Axios for API calls; types generated from the API OpenAPI in `types/api.d.ts`
- React Hook Form + Zod for forms and validation

## Project Structure
Everything lives at the repo root (no `src/`); the `@/*` alias maps to `./`.
```
app/            # App Router: (auth), buscar, propiedad/[id], requerimiento, cuenta, panel, backoffice, confirmar/[token], privacidad, terminos
components/     # ui/ primitives; features/, landing/, requirement/, account/, panel/, backoffice/, legal/
lib/api/        # axios instance (http.ts) + endpoint functions, one file per domain
lib/hooks/      # TanStack Query hooks, one file per domain
lib/            # analytics.ts, auth/, requirements/, utils/
types/          # api.d.ts (generated, never edit by hand) + domain types
proxy.ts        # route protection by role (Next 16 replaces middleware.ts with proxy.ts)
test/           # node --test
```

## API Communication
- Axios base URL from NEXT_PUBLIC_API_URL env variable
- All API calls live in `lib/api/` — never call axios directly in components
- TanStack Query hooks live in `lib/hooks/` — one file per domain

## Auth
- JWT lives in the API's httpOnly cookie `access_token` (never localStorage)
- Protected routes (`/panel/*`, `/backoffice/*`) are guarded in `proxy.ts`; the session comes from `/auth/me`
- Roles: SEEKER, CORPORATE, BROKER, OWNER, OPERATOR, ADMIN

## Naming Conventions
- Files: kebab-case (property-card.tsx)
- Components: PascalCase (PropertyCard)
- Hooks: camelCase prefixed with 'use' (useProperties)
- API functions: camelCase verb+noun (getProperties, createLead)
- Types: PascalCase, no 'I' prefix (Asset, Listing, Lead)

## TypeScript Types
Mirror the API entities exactly. Keep in `types/`:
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
- AI assistance is post-MVP (PRD §6.11). When it ships, extracted fields show as "Esto entendimos" with the source phrase and must be confirmed by the user before saving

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

## Context hygiene (this repo)

- Never search or read `.next/`, `out/`, `build/`, `coverage/`, `node_modules/` (except `node_modules/next/dist/docs/`), `pnpm-lock.yaml` or `tsconfig.tsbuildinfo`.
- `types/api.d.ts` is generated (~2.4k lines): grep for the type you need and Read by range; never read it whole.
- Search with the Grep tool, or `rg` in Bash (both skip gitignored paths; an explicit path such as `node_modules/next/dist/docs` is still searched). Plain `grep -r` needs `--exclude-dir=.next --exclude-dir=node_modules`; run `-l`/`-c` first and pipe through `head`.
- Broad "where is X handled" searches go to the Explore agent; only its conclusion comes back.
- Enforced by `.claude/settings.json` (deny rules + `.claude/hooks/context-guard.sh`): recursive grep without exclusions, `cat` of whole files, and Read of files over 300 lines without offset/limit are blocked.

<!-- ghosty-dev:agents -->

## Workflow

ghosty-dev is paused (2026-11-26). Work on `dev`; don't run `ghosty-dev claim`/`review`/`evidence` unless asked. Restore notes: `docs/ghosty-dev-restore/` and tag `ghosty-dev-full-2026-11-26`; lighter version: `docs/ghosty-dev-lite.md`.

Checks are git hooks in `.githooks/`, installed by `pnpm install` (`prepare` sets `core.hooksPath`). Pre-commit: lint; pre-push: `pnpm test`, `pnpm build` (typechecks) and, if the API answers on `localhost:3001`, that `types/api.d.ts` matches `pnpm gen:types`. If the API is down it prints «tipos NO verificados» and continues. Both skip when only `*.md` or `docs/**` changed.

GitHub CI (`.github/workflows/ci.yml`) runs only on PRs into `main`. Open a `dev` → `main` PR only to release; each push to it reruns CI. The user decides the merge.

Identifiers are always in English (variables, functions, keys, files); Spanish only for comments, messages, and test names.

Law: tests never call third-party services (analytics, maps, email, any external API) or a deployed API. Mock them inside the test, and never put real provider keys in test config.
