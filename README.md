# RsPlatform Web

Frontend de la plataforma inmobiliaria **industrial, comercial y terrenos**.

- Producto: [`prd.md`](./prd.md)
- Plan de migración: [`docs/update-plan.md`](./docs/update-plan.md)
- API: [RsPlatform-api](https://github.com/FrankIsmael/RsPlatform-api)

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Tipos del API (`types/api.d.ts`)

`types/api.d.ts` se genera desde el OpenAPI del API con `openapi-typescript`; no se edita a mano.

```sh
pnpm run gen:types                       # usa OPENAPI_URL (por defecto http://localhost:3001/api-json)
OPENAPI_URL=./openapi.json pnpm run gen:types   # también acepta una ruta de archivo
```

Necesita el API corriendo en local (o un `openapi.json`). En CI, el job `types-drift` baja el `openapi.json` que publica el CI del API en el release `openapi-latest` (secret `API_REPO_TOKEN`, PAT de lectura sobre RsPlatform-api), regenera los tipos y falla si `git diff --exit-code types/` no queda limpio. Si falla: corre `pnpm run gen:types` y sube el cambio.
