import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { io } from 'socket.io-client'
import { api, type ApiErrorBody } from '@/lib/axios'
import { notificationService } from '@/services/notification.service'
import type { AppNotification } from '@/types/notification'

const NOTIFICATIONS_KEY = ['notifications'] as const

export function useNotificationsQuery() {
  return useQuery<AppNotification[], ApiErrorBody>({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: () => notificationService.list(),
  })
}

/** Appends the next page (cursor = id of the last loaded item) to the cached list. */
export function useLoadMoreNotificationsMutation() {
  const queryClient = useQueryClient()
  return useMutation<AppNotification[], ApiErrorBody, string>({
    mutationFn: (cursor) => notificationService.list({ cursor }),
    onSuccess: (page) =>
      queryClient.setQueryData<AppNotification[]>(
        NOTIFICATIONS_KEY,
        (current) => {
          const seen = new Set((current ?? []).map((item) => item.id))
          return [
            ...(current ?? []),
            ...page.filter((item) => !seen.has(item.id)),
          ]
        },
      ),
  })
}

export const NOTIFICATIONS_PAGE_SIZE = 50

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient()
  return useMutation<AppNotification, ApiErrorBody, string>({
    mutationFn: notificationService.markRead,
    onSuccess: (updated) =>
      queryClient.setQueryData<AppNotification[]>(
        NOTIFICATIONS_KEY,
        (current) =>
          current?.map((item) => (item.id === updated.id ? updated : item)),
      ),
  })
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient()
  return useMutation<{ count: number }, ApiErrorBody, void>({
    mutationFn: notificationService.markAllRead,
    onSuccess: () =>
      queryClient.setQueryData<AppNotification[]>(
        NOTIFICATIONS_KEY,
        (current) => current?.map((item) => ({ ...item, isRead: true })),
      ),
  })
}

/**
 * Opens one Socket.IO connection per mounted caller (mount it once, in AppLayout) and merges pushed
 * 'notification' events into the list cache. Auth is the HttpOnly app_session cookie, hence withCredentials.
 */
export function useNotificationSocket() {
  const queryClient = useQueryClient()

  useEffect(() => {
    const socket = io(api.defaults.baseURL, { withCredentials: true })
    socket.on('notification', (incoming: AppNotification) => {
      queryClient.setQueryData<AppNotification[]>(
        NOTIFICATIONS_KEY,
        (current) => {
          if (!current) {
            // List not loaded yet — let the first fetch pick it up instead of seeding a partial cache.
            void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
            return current
          }
          return current.some((item) => item.id === incoming.id)
            ? current
            : [incoming, ...current]
        },
      )
      if (incoming.feedbackId) {
        void queryClient.invalidateQueries({
          queryKey: ['feedbacks', incoming.feedbackId],
        })
      }
    })
    return () => {
      socket.disconnect()
    }
  }, [queryClient])
}
