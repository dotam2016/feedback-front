import { api } from '@/lib/axios'
import type {
  Attachment,
  CommentRef,
  CreateCommentPayload,
  FeedbackComment,
} from '@/types/comment'

export const commentService = {
  /** Resolves a comment id to its feedback (permalink redirect). 403/404 carry no content. */
  async resolve(id: string): Promise<CommentRef> {
    const { data } = await api.get<CommentRef>(`/comments/${id}`)
    return data
  },
  async list(feedbackId: string): Promise<FeedbackComment[]> {
    const { data } = await api.get<FeedbackComment[]>(
      `/feedbacks/${feedbackId}/comments`,
    )
    return data
  },
  async create(
    feedbackId: string,
    payload: CreateCommentPayload,
  ): Promise<FeedbackComment> {
    const { data } = await api.post<FeedbackComment>(
      `/feedbacks/${feedbackId}/comments`,
      payload,
    )
    return data
  },
  async update(id: string, body: string): Promise<FeedbackComment> {
    const { data } = await api.patch<FeedbackComment>(`/comments/${id}`, {
      body,
    })
    return data
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/comments/${id}`)
  },
  /** Uploads before the comment exists (commentId = null); link it by passing the id in create({ attachmentIds }). */
  async uploadAttachment(feedbackId: string, file: File): Promise<Attachment> {
    const form = new FormData()
    form.append('file', file)
    const { data } = await api.post<Attachment>(
      `/feedbacks/${feedbackId}/attachments`,
      form,
      {
        // Drop the instance-default JSON Content-Type so the browser sets the multipart boundary.
        headers: { 'Content-Type': undefined },
      },
    )
    return data
  },
}
