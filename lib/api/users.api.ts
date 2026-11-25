import { searchRemoteUsers, updateRemoteUserRole } from './users-remote.ts'
import type { UserRole, UserSearchResult } from './types.ts'

export const searchUsers = (email: string): Promise<UserSearchResult[]> => searchRemoteUsers(email)

export const updateUserRole = (id: string, role: UserRole): Promise<void> => updateRemoteUserRole(id, role)
