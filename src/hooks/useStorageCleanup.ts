import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { storageCleanupService } from '@/services/storage-cleanup.service'
import type { ApiErrorBody } from '@/lib/axios'
import type {
  StorageCleanupConfirmResult,
  StorageCleanupFilter,
  StorageCleanupPreviewItem,
} from '@/types/storage-cleanup'

/** Preview only runs once the reviewer submits a filter (filter === null → idle). */
export function useStorageCleanupPreviewQuery(
  filter: StorageCleanupFilter | null,
) {
  return useQuery<StorageCleanupPreviewItem[], ApiErrorBody>({
    queryKey: ['storage-cleanup', 'preview', filter],
    queryFn: () =>
      storageCleanupService.preview(filter as StorageCleanupFilter),
    enabled: filter !== null,
    // A destructive-action preview must reflect the server now, never a cached list.
    staleTime: 0,
    gcTime: 0,
  })
}

export function useStorageCleanupConfirmMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    StorageCleanupConfirmResult,
    ApiErrorBody,
    StorageCleanupFilter
  >({
    mutationFn: storageCleanupService.confirm,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['storage-cleanup'] }),
  })
}
