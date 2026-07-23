export type UserRole = 'reviewer' | 'developer'
export type AccountStatus = 'active' | 'temporarily_locked' | 'disabled'

export interface GateResponse {
  success: boolean
}

export interface GatePayload {
  password: string
}

export interface LoginResponse {
  id: string
  username: string
  name: string
  role: UserRole
  mustChangePassword: boolean
}

export interface LoginPayload {
  username: string
  password: string
}

export interface MeResponse {
  type: 'session'
  sub: string
  role: UserRole
  iat: number
  exp: number
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}
