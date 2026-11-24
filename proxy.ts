import { NextResponse, type NextRequest } from 'next/server'
import { getSessionForCookie } from '@/lib/api/auth.api'
import { AUTH_COOKIE_NAME, decideRoute, isMockSource, rolesFor } from '@/lib/auth/route-guard'

// El proxy solo ordena la navegación; el API vuelve a revisar el rol en cada llamada.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const dataSource = process.env.NEXT_PUBLIC_DATA_SOURCE
  const hasSessionCookie = request.cookies.has(AUTH_COOKIE_NAME)

  const needsRole = rolesFor(pathname) !== null && !isMockSource(dataSource) && hasSessionCookie
  const user = needsRole ? await getSessionForCookie(request.headers.get('cookie') ?? '') : null

  const decision = decideRoute({ pathname, search, dataSource, hasSessionCookie, role: user?.role ?? null })
  if (decision.type === 'next') return NextResponse.next()
  return NextResponse.redirect(new URL(decision.to, request.url))
}

export const config = {
  matcher: ['/panel/:path*', '/backoffice/:path*'],
}
