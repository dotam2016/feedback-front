import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { commentService } from '@/services/comment.service'
import type { ApiErrorBody } from '@/lib/axios'
import type {
  Attachment,
  CommentRef,
  CreateCommentPayload,
  FeedbackComment,
} from '@/types/comment'

const commentsKey = (feedbackId: string) =>
  ['feedbacks', feedbackId, 'comments'] as const

export function useCommentsQuery(feedbackId: string) {
  return useQuery<FeedbackComment[], ApiErrorBody>({
    queryKey: commentsKey(feedbackId),
    queryFn: () => commentService.list(feedbackId),
  })
}

export function useCommentRefQuery(commentId: string) {
  return useQuery<CommentRef, ApiErrorBody>({
    queryKey: ['comments', commentId, 'ref'],
    queryFn: () => commentService.resolve(commentId),
    retry: false,
  })
}

export function useCreateCommentMutation(feedbackId: string) {
  const queryClient = useQueryClient()
  return useMutation<FeedbackComment, ApiErrorBody, CreateCommentPayload>({
    mutationFn: (payload) => commentService.create(feedbackId, payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: commentsKey(feedbackId) }),
  })
}

export function useUpdateCommentMutation(feedbackId: string) {
  const queryClient = useQueryClient()
  return useMutation<
    FeedbackComment,
    ApiErrorBody,
    { id: string; body: string }
  >({
    mutationFn: ({ id, body }) => commentService.update(id, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: commentsKey(feedbackId) }),
  })
}

export function useDeleteCommentMutation(feedbackId: string) {
  const queryClient = useQueryClient()
  return useMutation<void, ApiErrorBody, string>({
    mutationFn: commentService.remove,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: commentsKey(feedbackId) }),
  })
}

export function useUploadAttachmentMutation(feedbackId: string) {
  return useMutation<Attachment, ApiErrorBody, File>({
    mutationFn: (file) => commentService.uploadAttachment(feedbackId, file),
  })
}
