import type { AccountStatus, UserRole } from '@/types/auth'

export interface User {
  id: string
  username: string
  email: string
  name: string
  role: UserRole
  accountStatus: AccountStatus
  avatarUrl: string | null
  mustChangePassword: boolean
  createdAt: string
}

export interface UserLookup {
  id: string
  name: string
  role: UserRole
  avatarUrl: string | null
}

export interface CreateUserPayload {
  username: string
  email: string
  role: UserRole
  name?: string
}

export interface UpdateProfilePayload {
  name?: string
  avatarUrl?: string
}
