import { api } from '@/lib/axios'
import type { CreateRepositoryPayload, Repository } from '@/types/repository'

export const repositoryService = {
  async list(): Promise<Repository[]> {
    const { data } = await api.get<Repository[]>('/repositories')
    return data
  },

  async getById(id: string): Promise<Repository> {
    const { data } = await api.get<Repository>(`/repositories/${id}`)
    return data
  },

  async create(payload: CreateRepositoryPayload): Promise<Repository> {
    const { data } = await api.post<Repository>('/repositories', payload)
    return data
  },
}
