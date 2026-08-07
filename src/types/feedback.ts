export type FeedbackStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type FeedbackPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface FeedbackAssignee {
  feedbackId: string
  developerId: string
  createdAt: string
}

export interface Feedback {
  id: string
  issueId: string
  reviewerId: string
  title: string
  description: string | null
  status: FeedbackStatus
  priority: FeedbackPriority
  createdAt: string
  updatedAt: string
  closedAt: string | null
  assignees: FeedbackAssignee[]
}

export interface FeedbackListParams {
  status?: FeedbackStatus
  priority?: FeedbackPriority
}

export interface CreateFeedbackPayload {
  issueId: string
  title: string
  description?: string
  priority?: FeedbackPriority
  assigneeIds?: string[]
}

export interface UpdateFeedbackPayload {
  title?: string
  description?: string
  status?: FeedbackStatus
  priority?: FeedbackPriority
}
