import { useQuery } from '@tanstack/react-query'
import { feedbackService } from '@/services/feedback.service'
import { issueService } from '@/services/issue.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { Feedback, FeedbackListParams } from '@/types/feedback'
import type { Issue } from '@/types/issue'

export function useFeedbacksQuery(params: FeedbackListParams) {
  return useQuery<Feedback[], ApiErrorBody>({
    queryKey: ['feedbacks', params],
    queryFn: () => feedbackService.list(params),
  })
}

export function useIssuesQuery() {
  return useQuery<Issue[], ApiErrorBody>({
    queryKey: ['issues'],
    queryFn: issueService.list,
  })
}
