import { useQuery } from '@tanstack/react-query'
import { repositoryService } from '@/services/repository.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { Repository } from '@/types/repository'

export function useRepositoriesQuery() {
  return useQuery<Repository[], ApiErrorBody>({
    queryKey: ['repositories'],
    queryFn: repositoryService.list,
  })
}
