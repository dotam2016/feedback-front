import { useQuery } from '@tanstack/react-query'
import { dashboardService } from '@/services/dashboard.service'
import type { ApiErrorBody } from '@/lib/axios'
import type {
  DashboardSummary,
  DeveloperDetail,
  DeveloperSummary,
} from '@/types/dashboard'

export function useDashboardQuery() {
  return useQuery<DashboardSummary, ApiErrorBody>({
    queryKey: ['dashboard'],
    queryFn: dashboardService.getSummary,
  })
}

export function useDevelopersQuery() {
  return useQuery<DeveloperSummary[], ApiErrorBody>({
    queryKey: ['developers'],
    queryFn: dashboardService.listDevelopers,
  })
}

export function useDeveloperQuery(id: string) {
  return useQuery<DeveloperDetail, ApiErrorBody>({
    queryKey: ['developers', id],
    queryFn: () => dashboardService.getDeveloper(id),
  })
}
