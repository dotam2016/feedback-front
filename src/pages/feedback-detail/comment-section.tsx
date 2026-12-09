import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { Link2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PATHS } from '@/routes/paths'
import { useMeQuery } from '@/hooks/useAuth'
import {
  useCommentsQuery,
  useCreateCommentMutation,
  useDeleteCommentMutation,
  useUpdateCommentMutation,
  useUploadAttachmentMutation,
} from '@/hooks/useComments'
import { useUsersLookupQuery } from '@/hooks/useUsers'
import type { Attachment, FeedbackComment } from '@/types/comment'
import { CommentEditor } from './comment-editor'
import { groupIntoThreads, type CommentThread } from './comment-threads'
import { MarkdownBody } from './markdown-body'

const HIGHLIGHT_MS = 3000

function commentPermalink(feedbackId: string, commentId: string) {
  return `${window.location.origin}${PATHS.feedbackDetail(feedbackId)}?commentId=${commentId}`
}

interface CommentItemProps {
  comment: FeedbackComment
  feedbackId: string
  authorName: string
  canEdit: boolean
  canDelete: boolean
  /** Opens the thread's reply box; omitted when replying is not possible. */
  onReply?: () => void
}

function CommentItem({
  comment,
  feedbackId,
  authorName,
  canEdit,
  canDelete,
  onReply,
}: CommentItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(comment.body)
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const updateMutation = useUpdateCommentMutation(feedbackId)
  const deleteMutation = useDeleteCommentMutation(feedbackId)

  const copyLink = async () => {
    setCopyFailed(false)
    try {
      await navigator.clipboard.writeText(
        commentPermalink(feedbackId, comment.id),
      )
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopyFailed(true)
    }
  }

  const wasEdited = comment.updatedAt !== comment.createdAt

  return (
    <li id={`comment-${comment.id}`}>
      <Card>
        <CardContent className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              <span className="font-medium text-foreground">{authorName}</span>
              {comment.commentNo !== null && ` · #${comment.commentNo}`} ·{' '}
              {format(new Date(comment.createdAt), 'dd/MM/yyyy HH:mm')}
              {wasEdited && ' (đã sửa)'}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={copyLink}
                aria-label="Copy link bình luận"
              >
                <Link2 className="size-3.5" />
                {copied
                  ? 'Đã copy'
                  : copyFailed
                    ? 'Không copy được'
                    : 'Copy link'}
              </Button>
              {onReply && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onReply}
                >
                  Trả lời
                </Button>
              )}
              {canEdit && !isEditing && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDraft(comment.body)
                    setIsEditing(true)
                  }}
                >
                  Sửa
                </Button>
              )}
              {canDelete &&
                (isConfirmingDelete ? (
                  <>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(comment.id)}
                    >
                      Xác nhận xoá
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsConfirmingDelete(false)}
                    >
                      Huỷ
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsConfirmingDelete(true)}
                  >
                    Xoá
                  </Button>
                ))}
            </div>
          </div>

          {isEditing ? (
            <CommentEditor
              value={draft}
              onChange={setDraft}
              submitLabel="Lưu"
              isSubmitting={updateMutation.isPending}
              errorMessage={updateMutation.error?.message?.join(' ')}
              onCancel={() => setIsEditing(false)}
              onSubmit={() =>
                updateMutation.mutate(
                  { id: comment.id, body: draft },
                  { onSuccess: () => setIsEditing(false) },
                )
              }
            />
          ) : (
            <MarkdownBody>{comment.body}</MarkdownBody>
          )}
          {deleteMutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              {deleteMutation.error.message.join(' ')}
            </p>
          )}
        </CardContent>
      </Card>
    </li>
  )
}

/** Draft + attachment-upload state shared by the top-level composer and reply boxes. */
function useCommentComposer(feedbackId: string, parentId?: string) {
  const createMutation = useCreateCommentMutation(feedbackId)
  const uploadMutation = useUploadAttachmentMutation(feedbackId)
  const [draft, setDraft] = useState('')
  const [uploaded, setUploaded] = useState<Attachment[]>([])

  const uploadFile = async (file: File) => {
    const attachment = await uploadMutation.mutateAsync(file)
    setUploaded((current) => [...current, attachment])
    return attachment
  }

  const submit = (onDone?: () => void) => {
    // Only link uploads whose URL is still referenced in the final body (the user may have deleted the markdown).
    const attachmentIds = uploaded
      .filter(
        (attachment) =>
          attachment.fileUrl && draft.includes(attachment.fileUrl),
      )
      .map((attachment) => attachment.id)
    createMutation.mutate(
      {
        body: draft,
        ...(attachmentIds.length > 0 ? { attachmentIds } : {}),
        ...(parentId ? { parentId } : {}),
      },
      {
        onSuccess: () => {
          setDraft('')
          setUploaded([])
          onDone?.()
        },
      },
    )
  }

  return { draft, setDraft, uploadFile, submit, createMutation }
}

interface ThreadProps {
  thread: CommentThread
  feedbackId: string
  nameOf: (id: string | null) => string
  meId: string | undefined
  isReviewer: boolean
}

// Threads with more replies than this can be collapsed.
const COLLAPSE_AFTER = 3

function CommentThreadItem({
  thread,
  feedbackId,
  nameOf,
  meId,
  isReviewer,
}: ThreadProps) {
  const [isReplying, setIsReplying] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const composer = useCommentComposer(feedbackId, thread.root.id)
  const { replies } = thread

  const itemProps = (comment: FeedbackComment) => ({
    comment,
    feedbackId,
    authorName: nameOf(comment.authorId),
    canEdit: !!meId && comment.authorId === meId,
    canDelete: isReviewer || (!!meId && comment.authorId === meId),
    // A reply to a reply attaches to the same thread (GitLab style), so every item opens the one reply box.
    onReply: () => {
      setIsCollapsed(false)
      setIsReplying(true)
    },
  })

  return (
    <li className="flex flex-col gap-2">
      {thread.root.deletedAt ? (
        <p
          id={`comment-${thread.root.id}`}
          className="rounded-lg border border-dashed px-4 py-3 text-sm italic text-muted-foreground"
        >
          Bình luận đã bị xóa
        </p>
      ) : (
        <ul>
          <CommentItem {...itemProps(thread.root)} />
        </ul>
      )}
      {replies.length > COLLAPSE_AFTER && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          aria-expanded={!isCollapsed}
          onClick={() => setIsCollapsed((value) => !value)}
        >
          {isCollapsed ? `Hiện ${replies.length} trả lời` : 'Ẩn trả lời'}
        </Button>
      )}
      {(replies.length > 0 || isReplying) && (
        <div className="ml-6 flex flex-col gap-2 border-l-2 pl-4 sm:ml-10">
          {!isCollapsed && replies.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label="Trả lời">
              {replies.map((reply) => (
                <CommentItem key={reply.id} {...itemProps(reply)} />
              ))}
            </ul>
          )}
          {isReplying && (
            <Card>
              <CardContent>
                <CommentEditor
                  value={composer.draft}
                  onChange={composer.setDraft}
                  submitLabel="Gửi trả lời"
                  isSubmitting={composer.createMutation.isPending}
                  errorMessage={composer.createMutation.error?.message?.join(
                    ' ',
                  )}
                  uploadFile={composer.uploadFile}
                  onCancel={() => {
                    composer.setDraft('')
                    setIsReplying(false)
                  }}
                  onSubmit={() => composer.submit(() => setIsReplying(false))}
                />
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </li>
  )
}

interface CommentSectionProps {
  feedbackId: string
}

export function CommentSection({ feedbackId }: CommentSectionProps) {
  const [searchParams] = useSearchParams()
  const targetCommentId = searchParams.get('commentId')
  const meQuery = useMeQuery()
  const commentsQuery = useCommentsQuery(feedbackId)
  const composer = useCommentComposer(feedbackId)
  const scrolledFor = useRef<string | null>(null)

  const comments = commentsQuery.data
  const authorIds = [
    ...new Set(
      (comments ?? [])
        .map((c) => c.authorId)
        .filter((id): id is string => !!id),
    ),
  ]
  const lookupQuery = useUsersLookupQuery(authorIds)
  const nameOf = (id: string | null) =>
    lookupQuery.data?.find((user) => user.id === id)?.name ?? '—'

  // Scroll to + briefly highlight the permalinked comment once comments have rendered (once per target).
  useEffect(() => {
    if (
      !targetCommentId ||
      !comments ||
      scrolledFor.current === targetCommentId
    )
      return
    const el = document.getElementById(`comment-${targetCommentId}`)
    if (!el) return
    scrolledFor.current = targetCommentId
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    // Plain DOM class (the <li> has no React-managed className) so no state update is needed.
    el.classList.add('comment-highlight')
    window.setTimeout(
      () => el.classList.remove('comment-highlight'),
      HIGHLIGHT_MS,
    )
  }, [targetCommentId, comments])

  const meId = meQuery.data?.sub
  const isReviewer = meQuery.data?.role === 'reviewer'
  const threads = groupIntoThreads(comments ?? [])

  return (
    <section className="flex flex-col gap-4" aria-label="Bình luận">
      <h2 className="text-lg font-semibold">
        Bình luận{comments ? ` (${comments.filter((c) => !c.deletedAt).length})` : ''}
      </h2>

      {commentsQuery.isPending && (
        <p className="text-sm text-muted-foreground">Đang tải bình luận...</p>
      )}
      {commentsQuery.isError && (
        <p className="text-sm text-destructive">Không tải được bình luận.</p>
      )}
      {comments && comments.length === 0 && (
        <p className="text-sm text-muted-foreground">Chưa có bình luận nào.</p>
      )}

      <ul className="flex flex-col gap-3">
        {threads.map((thread) => (
          <CommentThreadItem
            key={thread.root.id}
            thread={thread}
            feedbackId={feedbackId}
            nameOf={nameOf}
            meId={meId}
            isReviewer={isReviewer}
          />
        ))}
      </ul>

      <Card>
        <CardContent>
          <CommentEditor
            value={composer.draft}
            onChange={composer.setDraft}
            submitLabel="Gửi bình luận"
            isSubmitting={composer.createMutation.isPending}
            errorMessage={composer.createMutation.error?.message?.join(' ')}
            uploadFile={composer.uploadFile}
            onSubmit={() => composer.submit()}
          />
        </CardContent>
      </Card>
    </section>
  )
}
