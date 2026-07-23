import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { feedbackService } from '@/services/feedback.service'
import { issueService } from '@/services/issue.service'
import { repositoryService } from '@/services/repository.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { Feedback, FeedbackListParams, FeedbackPriority } from '@/types/feedback'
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
