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
<!-- ghosty-dev:agents -->
## Work log (ghosty-dev)

This repo uses **ghosty-dev**: tasks are GitHub issues labeled `ghosty-dev:*` and they close with
evidence. Do not use markdown TODO lists to track the work.

1. **The work lives in the log, not in the session.** Start with `ghosty-dev ready --json`, claim one with
   `ghosty-dev claim <n>`, and work only in its worktree (`../<repo>-<n>`, branch `ghosty-dev/<n>-…`).
2. **Evidence is what gets reviewed.** With CI green, another agent with a clean context reviews the PR
   (subagent `ghosty-dev-revisor-web`, or `ghosty-dev review <n>` in another session); you do not grade yourself. Once the review
   has 0 open findings: `ghosty-dev evidence <n> --file evidencia.md`
   (sections «Qué se hizo» (what was done), «Verificación» (verification) with `$ …` commands and their real output, «CI» with the result and link,
   «Preview», «Criterios de aceptación» (acceptance criteria) all checked off). The PR includes `Closes #<n>`; without a review of the current commit and without
   evidence, the `ghosty-dev/evidencia` check blocks the merge. Never close an issue without evidence.
3. **Wait on the event.** With the PR open, `ghosty-dev wait <n> --watch` waits for CI in a single call (5 min cap); if it takes longer, claim another open item or stop.
   `ghosty-dev ready` offers it again once CI finishes.
4. **Docs-only PRs skip the flow.** A PR that changes only `*.md` or `docs/**` uses a `docs/<slug>` branch, has no issue and no `Closes #n`, and skips review and evidence; the gate checks its files. `AGENTS.md`, `CLAUDE.md`, `CLAUDE.local.md`, `prd.md`, `.mcp.json`, `.github/` and `.claude/` (in any folder) always take the full flow. The person still decides the merge.

One writer per open item. What the person asks for and what you discover go into a new open item
(`ghosty-dev add "title" --goal … --criteria …`), and if it blocks you: `ghosty-dev block <n> --by <m>`. The person (the Clerk) reads the evidence and
decides the merge. Identifiers are always in English (variables, functions, keys, files); Spanish only for comments, messages, and test names. Spec: the ghosty-dev package's `SPEC.md`.
<!-- /ghosty-dev:agents -->
