import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { feedbackService } from '@/services/feedback.service'
import { issueService } from '@/services/issue.service'
import { repositoryService } from '@/services/repository.service'
import type { ApiErrorBody } from '@/lib/axios'
import type {
  Feedback,
  FeedbackListParams,
  FeedbackPriority,
  UpdateFeedbackPayload,
} from '@/types/feedback'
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

export function useFeedbackQuery(feedbackId: string) {
  return useQuery<Feedback, ApiErrorBody>({
    queryKey: ['feedbacks', feedbackId],
    queryFn: () => feedbackService.getById(feedbackId),
  })
}

export function useIssueQuery(issueId: string | undefined) {
  return useQuery<Issue, ApiErrorBody>({
    queryKey: ['issues', issueId],
    queryFn: () => issueService.getById(issueId as string),
    enabled: !!issueId,
  })
}

export type NewRepositoryInput = {
  mode: 'new'
  name: string
  gitlabProjectUrl?: string
  description?: string
}
export type ExistingRepositoryInput = { mode: 'existing'; repositoryId: string }
export type RepositoryInput = NewRepositoryInput | ExistingRepositoryInput

export type NewIssueInput = {
  mode: 'new'
  issueTitle: string
  issueUrl?: string
  issueIid?: string
  repository: RepositoryInput
}
export type ExistingIssueInput = { mode: 'existing'; issueId: string }
export type IssueInput = NewIssueInput | ExistingIssueInput

export interface CreateFeedbackFlowInput {
  issue: IssueInput
  title: string
  description?: string
  priority: FeedbackPriority
  assigneeIds: string[]
}

export function useCreateFeedbackMutation() {
  const queryClient = useQueryClient()

  return useMutation<Feedback, ApiErrorBody, CreateFeedbackFlowInput>({
    mutationFn: async (input) => {
      let issueId: string

      if (input.issue.mode === 'existing') {
        issueId = input.issue.issueId
      } else {
        let repositoryId: string
        if (input.issue.repository.mode === 'existing') {
          repositoryId = input.issue.repository.repositoryId
        } else {
          const repository = await repositoryService.create({
            name: input.issue.repository.name,
            gitlabProjectUrl: input.issue.repository.gitlabProjectUrl,
            description: input.issue.repository.description,
          })
          repositoryId = repository.id
        }

        const issue = await issueService.create({
          repoId: repositoryId,
          issueTitle: input.issue.issueTitle,
          issueUrl: input.issue.issueUrl,
          issueIid: input.issue.issueIid,
        })
        issueId = issue.id
      }

      return feedbackService.create({
        issueId,
        title: input.title,
        description: input.description,
        priority: input.priority,
        assigneeIds: input.assigneeIds,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feedbacks'] })
      queryClient.invalidateQueries({ queryKey: ['issues'] })
      queryClient.invalidateQueries({ queryKey: ['repositories'] })
    },
  })
}

export function useUpdateFeedbackMutation(feedbackId: string) {
  const queryClient = useQueryClient()

  return useMutation<Feedback, ApiErrorBody, UpdateFeedbackPayload>({
    mutationFn: (payload) => feedbackService.update(feedbackId, payload),
    onSuccess: (feedback) => {
      // Merge rather than replace: the PATCH response does not include the
      // `assignees` field (unlike GET), so replacing the cache wholesale
      // would wipe it out and crash consumers that read feedback.assignees.
      queryClient.setQueryData<Feedback>(['feedbacks', feedbackId], (old) =>
        old ? { ...old, ...feedback } : feedback,
      )
      // Only invalidate the list queries (key: ['feedbacks', params]) — the
      // detail query (key: ['feedbacks', feedbackId]) already has the fresh
      // mutation response via setQueryData above; invalidating it too would
      // trigger a redundant refetch that races the update we just applied.
      queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === 'feedbacks' && query.queryKey[1] !== feedbackId,
      })
    },
  })
}

export interface UpdateFeedbackAssigneesInput {
  toAdd: string[]
  toRemove: string[]
}

export function useUpdateFeedbackAssigneesMutation(feedbackId: string) {
  const queryClient = useQueryClient()

  return useMutation<void, ApiErrorBody, UpdateFeedbackAssigneesInput>({
    mutationFn: async ({ toAdd, toRemove }) => {
      for (const developerId of toRemove) {
        await feedbackService.unassignDeveloper(feedbackId, developerId)
      }
      for (const developerId of toAdd) {
        await feedbackService.assignDeveloper(feedbackId, developerId)
      }
    },
    onSettled: () => {
      // Refetch regardless of success/failure so the UI always reflects
      // true server state, even after a partial failure (some calls landed,
      // one didn't) — the caller's diff-on-retry logic depends on this.
      queryClient.invalidateQueries({ queryKey: ['feedbacks', feedbackId] })
      // Also invalidate list queries (key: ['feedbacks', params]) so the
      // feedback list view reflects updated assignees, matching the pattern
      // used by useUpdateFeedbackMutation above.
      queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === 'feedbacks' && query.queryKey[1] !== feedbackId,
      })
    },
  })
}
