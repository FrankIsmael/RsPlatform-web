<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->


# Real Estate Community Platform — Web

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
- Roles: USER, PROPERTY_OWNER, REFERRER, ADMIN

## Naming Conventions
- Files: kebab-case (property-card.tsx)
- Components: PascalCase (PropertyCard)
- Hooks: camelCase prefixed with 'use' (useProperties)
- API functions: camelCase verb+noun (getProperties, createLead)
- Types: PascalCase, no 'I' prefix (Property, Lead, Deal)

## TypeScript Types
Mirror the API entities exactly. Keep in `src/types/`:
- User, Property, Lead, Deal, Commission, Referral
- Enums: PropertyStatus, LeadStatus, DealStatus, UserRole
- Never use `any`

## Forms
- Always use React Hook Form + Zod schema validation
- Zod schemas live next to the form component or in a `schemas/` subfolder
- Show inline field errors, not just toast errors

## Referral Link Logic
- Extract `?ref=` param from URL on the property detail page
- Store ref code in sessionStorage immediately on page load
- Send referral_code with the lead capture form submission
- This is core business logic — handle it carefully

## UI Conventions
- Tailwind only — no inline styles, no CSS modules
- Mobile-first responsive design
- Loading states: use TanStack Query's `isLoading` + skeleton components
- Error states: always handle, never silently fail
- Empty states: always show a message, never a blank section

## Role-Based UI
- Admin sees: approve/reject property buttons, lead pipeline table, close deal button
- Property Owner sees: my properties list, lead notifications
- Referrer sees: referral link generator, commission tracker
- User sees: property browsing only
- Hide UI elements based on role — but API enforces the real rules

## Do NOT
- Use `any` type
- Call axios directly in components or pages
- Store JWT in localStorage (XSS risk)
- Put business logic in components (belongs in hooks or api layer)
- Hardcode the API URL — always use NEXT_PUBLIC_API_URL
- Skip loading and error states in TanStack Query usage