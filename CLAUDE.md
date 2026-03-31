# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
pnpm dev        # Start dev server on port 3000
pnpm build      # Production build
pnpm lint       # Run ESLint
```

Package manager is **pnpm** — do not use npm or yarn.

No test runner is configured yet.

## Current State vs AGENTS.md Intent

AGENTS.md describes the target architecture (`src/` layout, axios, Zustand). The project is early-stage and not yet there:

- Pages live at `app/` (root), not `src/app/`. The `@/*` path alias maps to the **repo root** (`./`), not `src/`.
- **axios is not installed** — add it before writing any API layer code.
- **Zustand is not installed** — implement auth state with React Context until added.
- When creating the `src/` directory structure from AGENTS.md, update `tsconfig.json` paths (`@/*` → `./src/*`) and move `app/` accordingly.

## Important: Next.js Version

This repo runs **Next.js 16.2.0** with **React 19**, which are significantly newer than training data. Before writing Next.js-specific code (routing, data fetching, caching, middleware), read the relevant guide in `node_modules/next/dist/docs/` — APIs and conventions may have changed.
