# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
pnpm dev        # Start dev server on port 3000
pnpm build      # Production build
pnpm lint       # Run ESLint
pnpm test       # node --test 'test/*.test.mjs'
pnpm gen:types  # regenerate types/api.d.ts from the API OpenAPI
```

Package manager is **pnpm** — do not use npm or yarn.

## Layout

Pages live at `app/` (root), not `src/app/`. The `@/*` path alias maps to the **repo root** (`./`). There is no `middleware.ts`: route protection lives in `proxy.ts` (root). Axios is installed and used only through `lib/api/`. There is no Zustand; session state comes from `/auth/me` via TanStack Query.

## Important: Next.js Version

This repo runs **Next.js 16.2.0** with **React 19**, which are significantly newer than training data. Before writing Next.js-specific code (routing, data fetching, caching, proxy), read the relevant guide in `node_modules/next/dist/docs/` — APIs and conventions may have changed.
