import { api } from '@/lib/axios'
import type {
  DashboardSummary,
  DeveloperDetail,
  DeveloperSummary,
} from '@/types/dashboard'

export const dashboardService = {
  async getSummary(): Promise<DashboardSummary> {
    const { data } = await api.get<DashboardSummary>('/dashboard')
    return data
  },
  async listDevelopers(): Promise<DeveloperSummary[]> {
    const { data } = await api.get<DeveloperSummary[]>('/developers')
    return data
  },
  async getDeveloper(id: string): Promise<DeveloperDetail> {
    const { data } = await api.get<DeveloperDetail>(`/developers/${id}`)
    return data
  },
}
