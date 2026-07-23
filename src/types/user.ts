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
