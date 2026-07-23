import { api } from '@/lib/axios'
import type { Issue } from '@/types/issue'

export const issueService = {
  async list(): Promise<Issue[]> {
    const { data } = await api.get<Issue[]>('/issues')
    return data
  },
}
