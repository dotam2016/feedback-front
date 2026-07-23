import type { UserRole } from '@/types/auth'

export const PAGE_SIZE_OPTIONS = [10, 20, 50]
export const APP_NAME = 'Issue Feedback Tracker'

export const ROLE_LABEL: Record<UserRole, string> = {
  reviewer: 'Reviewer',
  developer: 'Developer',
}
