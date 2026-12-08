import { api } from '@/lib/axios'
import type { AppNotification } from '@/types/notification'

export const notificationService = {
  /** Newest first; the backend pages 50 at a time — pass the last id as `cursor` for the next page. */
  async list(
    params: { unreadOnly?: boolean; cursor?: string } = {},
  ): Promise<AppNotification[]> {
    const { data } = await api.get<AppNotification[]>('/notifications', {
      params: {
        ...(params.unreadOnly ? { unread: 'true' } : {}),
        ...(params.cursor ? { cursor: params.cursor } : {}),
      },
    })
    return data
  },
  async markRead(id: string): Promise<AppNotification> {
    const { data } = await api.patch<AppNotification>(
      `/notifications/${id}/read`,
    )
    return data
  },
  async markAllRead(): Promise<{ count: number }> {
    const { data } = await api.post<{ count: number }>(
      '/notifications/read-all',
    )
    return data
  },
}
