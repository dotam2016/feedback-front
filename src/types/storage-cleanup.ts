import type { FeedbackStatus } from '@/types/feedback'

/** All fields optional and AND-combined by the backend; numbers/dates are sent as strings. */
export interface StorageCleanupFilter {
  olderThanDays?: string
  dateFrom?: string
  dateTo?: string
  feedbackStatus?: FeedbackStatus
}

export interface StorageCleanupPreviewItem {
  id: string
  feedbackId: string | null
  filePath: string | null
  fileUrl: string | null
  mimeType: string | null
  sizeBytes: number | null
  createdBy: string | null
  createdAt: string
}

export interface StorageCleanupConfirmResult {
  count: number
  deletedIds: string[]
  failedIds: string[]
}
