import { api } from '@/lib/axios'
import type { AccountStatus } from '@/types/auth'
import type {
  CreateUserPayload,
  UpdateProfilePayload,
  User,
  UserLookup,
} from '@/types/user'

export const userService = {
  async list(status?: AccountStatus): Promise<User[]> {
    const { data } = await api.get<User[]>('/users', {
      params: status ? { status } : undefined,
    })
    return data
  },
  async getMe(): Promise<User> {
    const { data } = await api.get<User>('/users/me')
    return data
  },
  async updateMe(payload: UpdateProfilePayload): Promise<User> {
    const { data } = await api.patch<User>('/users/me', payload)
    return data
  },
  async create(payload: CreateUserPayload): Promise<User> {
    const { data } = await api.post<User>('/users', payload)
    return data
  },
  async unlock(id: string): Promise<User> {
    const { data } = await api.post<User>(`/users/${id}/unlock`)
    return data
  },
  async resetPassword(id: string): Promise<User> {
    const { data } = await api.post<User>(`/users/${id}/reset-password`)
    return data
  },

  async lookup(ids: string[]): Promise<UserLookup[]> {
    const { data } = await api.get<UserLookup[]>('/users/lookup', {
      params: { ids: ids.join(',') },
    })
    return data
  },
}
