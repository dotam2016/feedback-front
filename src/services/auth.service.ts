import { api } from '@/lib/axios'
import type {
  GatePayload,
  GateResponse,
  LoginPayload,
  LoginResponse,
  MeResponse,
} from '@/types/auth'

export const authService = {
  async gate(payload: GatePayload): Promise<GateResponse> {
    const { data } = await api.post<GateResponse>('/auth/gate', payload)
    return data
  },

  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await api.post<LoginResponse>('/auth/login', payload)
    return data
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout')
  },

  async me(): Promise<MeResponse> {
    const { data } = await api.get<MeResponse>('/auth/me')
    return data
  },
}
