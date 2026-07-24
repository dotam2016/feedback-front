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

export function useRepositoryQuery(repositoryId: string | undefined) {
  return useQuery<Repository, ApiErrorBody>({
    queryKey: ['repositories', repositoryId],
    queryFn: () => repositoryService.getById(repositoryId as string),
    enabled: !!repositoryId,
  })
}
