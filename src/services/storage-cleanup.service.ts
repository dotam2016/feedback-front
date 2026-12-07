import { api } from '@/lib/axios'
import type {
  StorageCleanupConfirmResult,
  StorageCleanupFilter,
  StorageCleanupPreviewItem,
} from '@/types/storage-cleanup'

export const storageCleanupService = {
  async preview(
    filter: StorageCleanupFilter,
  ): Promise<StorageCleanupPreviewItem[]> {
    const { data } = await api.get<StorageCleanupPreviewItem[]>(
      '/storage-cleanup/preview',
      {
        params: filter,
      },
    )
    return data
  },
  async confirm(
    filter: StorageCleanupFilter,
  ): Promise<StorageCleanupConfirmResult> {
    const { data } = await api.post<StorageCleanupConfirmResult>(
      '/storage-cleanup/confirm',
      filter,
    )
    return data
  },
}
