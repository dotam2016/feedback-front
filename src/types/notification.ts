export type NotificationType =
  'commented' | 'assigned' | 'status_changed' | 'mentioned'

export interface AppNotification {
  id: string
  userId: string | null
  feedbackId: string | null
  type: NotificationType | null
  title: string | null
  body: string | null
  isRead: boolean
  createdAt: string
}
