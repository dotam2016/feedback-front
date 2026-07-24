import { api } from '@/lib/axios'
import type { CreateIssuePayload, Issue } from '@/types/issue'

export const issueService = {
  async list(): Promise<Issue[]> {
    const { data } = await api.get<Issue[]>('/issues')
    return data
  },

  async getById(id: string): Promise<Issue> {
    const { data } = await api.get<Issue>(`/issues/${id}`)
    return data
  },

  async create(payload: CreateIssuePayload): Promise<Issue> {
    const { data } = await api.post<Issue>('/issues', payload)
    return data
  },
}
