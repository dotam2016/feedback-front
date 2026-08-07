import { api } from '@/lib/axios'
import type { User, UserLookup } from '@/types/user'

export const userService = {
  async list(): Promise<User[]> {
    const { data } = await api.get<User[]>('/users')
    return data
  },

  async lookup(ids: string[]): Promise<UserLookup[]> {
    const { data } = await api.get<UserLookup[]>('/users/lookup', {
      params: { ids: ids.join(',') },
    })
    return data
  },
}
