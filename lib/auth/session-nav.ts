import type { SessionUser, UserRole } from '../api/types.ts'
import { homeForRole } from './route-guard.ts'

const HOME_LABELS: Record<string, string> = {
  '/cuenta': 'Mi cuenta',
  '/panel': 'Panel',
  '/backoffice': 'Backoffice',
}

export const homeLinkForRole = (role: UserRole): { href: string; label: string } => {
  const href = homeForRole(role)
  return { href, label: HOME_LABELS[href] }
}

export type SessionNav =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; home: { href: string; label: string } }

export function toSessionNav(session: { user: SessionUser | null; isPending: boolean; isError: boolean }): SessionNav {
  if (session.isPending) return { status: 'loading' }
  if (session.isError || !session.user) return { status: 'anonymous' }
  return { status: 'authenticated', home: homeLinkForRole(session.user.role) }
}
