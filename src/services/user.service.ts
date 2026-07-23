import { api } from '@/lib/axios'
import type { User } from '@/types/user'

export const userService = {
  async list(): Promise<User[]> {
    const { data } = await api.get<User[]>('/users')
    return data
  },
}
