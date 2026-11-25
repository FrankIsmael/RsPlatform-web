import type { AxiosInstance } from 'axios'
import { http } from './http.ts'
import { isRole } from './auth.api.ts'
import type { UserRole, UserSearchResult } from './types.ts'

export const MAX_EMAIL_LENGTH = 254

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export async function searchRemoteUsers(email: string, client: AxiosInstance = http()): Promise<UserSearchResult[]> {
  const res = await client.get('/users', { params: { email: email.trim().slice(0, MAX_EMAIL_LENGTH) } })
  const body: unknown = res.data
  if (!Array.isArray(body)) return []
  return body.flatMap((row): UserSearchResult[] => {
    if (!isRecord(row)) return []
    const { id, email: address, role } = row
    return typeof id === 'string' && typeof address === 'string' && isRole(role) ? [{ id, email: address, role }] : []
  })
}

export async function updateRemoteUserRole(id: string, role: UserRole, client: AxiosInstance = http()): Promise<void> {
  await client.patch(`/users/${encodeURIComponent(id)}/role`, { role })
}
