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

## Sesión: cookie `access_token` y `COOKIE_DOMAIN`

El API guarda el JWT en la cookie httpOnly `access_token` (`RsPlatform-api/src/auth/auth-cookie.ts`). El navegador la manda en las llamadas de axios al API (`withCredentials: true`), pero `proxy.ts` corre en el servidor de la web y solo ve las cookies del dominio de la web. Si no ve `access_token`, trata al usuario como anónimo y redirige `/panel/*` y `/backoffice/*` a `/login`, aunque el login haya funcionado.

Por eso, cuando web y API viven en subdominios distintos, el API debe emitir la cookie para el **dominio padre que comparten**:

| Variable (API) | Valor | Para qué |
|---|---|---|
| `COOKIE_DOMAIN` | `.ejemplo.com` | La cookie vale para `app.ejemplo.com` (web) y `api.ejemplo.com` (API). Sin ella, la cookie queda solo en el host del API. |
| `CORS_ORIGIN` | `https://app.ejemplo.com` | Origen de la web; el API responde con `credentials: true`. |
| `COOKIE_SAMESITE` | `lax` (por defecto) | Basta entre subdominios del mismo sitio. `none` solo si web y API están en sitios distintos (fuerza `secure`). |

- **Requisito**: web y API deben compartir un dominio registrable (`app.ejemplo.com` + `api.ejemplo.com`). Con dominios sin relación (por ejemplo `*.vercel.app` y `*.azurewebsites.net`) ningún `COOKIE_DOMAIN` sirve: el navegador rechaza una cookie para un dominio que no es padre del host que la emite, y el proxy nunca la verá. `*.vercel.app` y `*.azurewebsites.net` son sufijos públicos, así que tampoco sirve `COOKIE_DOMAIN=.vercel.app`.
- **Local**: web en `localhost:3000` y API en `localhost:3001` comparten host (las cookies no distinguen puerto); se deja `COOKIE_DOMAIN` vacío.
- **Verificar**: tras el login, en DevTools → Application → Cookies del dominio de la web debe aparecer `access_token` con `Domain` igual a `COOKIE_DOMAIN`.
