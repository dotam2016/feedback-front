import type { AccountStatus, UserRole } from '@/types/auth'
import type { FeedbackPriority, FeedbackStatus } from '@/types/feedback'

export const PAGE_SIZE_OPTIONS = [10, 20, 50]
export const APP_NAME = 'Issue Feedback Tracker'

export const ROLE_LABEL: Record<UserRole, string> = {
  reviewer: 'Reviewer',
  developer: 'Developer',
}

export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  open: 'Mở',
  in_progress: 'Đang xử lý',
  resolved: 'Đã giải quyết',
  closed: 'Đã đóng',
}

export const FEEDBACK_PRIORITY_LABEL: Record<FeedbackPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  urgent: 'Khẩn cấp',
}

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  active: 'Hoạt động',
  temporarily_locked: 'Bị khoá tạm thời',
  disabled: 'Đã vô hiệu hoá',
}

/** Default password the backend assigns on create / reset (POST /users, /users/:id/reset-password). */
export const DEFAULT_PASSWORD_HINT = 'Hivelab123@'
