export interface Attachment {
  id: string
  feedbackId: string | null
  commentId: string | null
  fileUrl: string | null
  mimeType: string | null
  sizeBytes: number | null
  createdBy: string | null
  createdAt: string
}

export interface CommentRef {
  id: string
  feedbackId: string
  commentNo: number | null
}

export interface FeedbackComment {
  id: string
  feedbackId: string | null
  authorId: string | null
  commentNo: number | null
  /** Parent comment id; null for top-level comments. */
  parentId: string | null
  body: string
  createdAt: string
  updatedAt: string
  /** Set on a tombstone: a deleted root kept only because it still has live replies (body is empty). */
  deletedAt: string | null
  /** Live replies under this comment (0 on replies). */
  replyCount?: number
  attachments: Attachment[]
}

export interface CreateCommentPayload {
  body: string
  attachmentIds?: string[]
  parentId?: string
}
