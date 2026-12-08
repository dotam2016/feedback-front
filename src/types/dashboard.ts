// Contract: backend docs/api-dashboard-developers.md (GET /dashboard, /developers, /developers/:id).
import type { AccountStatus } from '@/types/auth'
import type { FeedbackPriority, FeedbackStatus } from '@/types/feedback'

export interface DeveloperCounts {
  total: number
  open: number
  inProgress: number
  resolved: number
  closed: number
}

export interface DeveloperSummary {
  id: string
  name: string
  avatarUrl: string | null
  accountStatus: AccountStatus
  counts: DeveloperCounts
}

export interface DashboardSummary {
  /** 'all' for reviewers, 'visible' for developers (only what they may see). */
  scope: 'all' | 'visible'
  total: number
  byStatus: Record<FeedbackStatus, number>
  byPriority: Record<FeedbackPriority, number>
  newLast7Days: number
  /** open/in_progress feedback not updated for > 7 days (the schema has no due date, so no true "overdue"). */
  staleOver7Days: number
  /** Always [] for developers. */
  byDeveloper: DeveloperSummary[]
}

export interface DeveloperFeedback {
  id: string
  title: string
  status: FeedbackStatus
  priority: FeedbackPriority | null
  createdAt: string
  updatedAt: string
  closedAt: string | null
  issue: {
    id: string
    repoId: string
    issueTitle: string
    issueUrl: string | null
    issueIid: string | null
  }
}

export interface DeveloperDetail extends DeveloperSummary {
  feedbacks: DeveloperFeedback[]
}
