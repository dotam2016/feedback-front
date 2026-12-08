import type { FeedbackComment } from '@/types/comment'

export interface CommentThread {
  root: FeedbackComment
  /** Chronological (input order); includes replies to replies, flattened like GitLab discussions. */
  replies: FeedbackComment[]
}

/**
 * Groups a flat, createdAt-ascending comment list into threads.
 * A reply to a reply attaches to the same thread; a reply whose parent is missing becomes its own thread.
 */
export function groupIntoThreads(comments: FeedbackComment[]): CommentThread[] {
  const byId = new Map(comments.map((c) => [c.id, c]))
  const rootIdOf = (comment: FeedbackComment): string => {
    const seen = new Set<string>()
    let current = comment
    while (current.parentId && byId.has(current.parentId) && !seen.has(current.id)) {
      seen.add(current.id)
      current = byId.get(current.parentId)!
    }
    return current.id
  }

  const threads = new Map<string, CommentThread>()
  for (const comment of comments) {
    if (rootIdOf(comment) === comment.id) {
      threads.set(comment.id, { root: comment, replies: [] })
    }
  }
  for (const comment of comments) {
    const rootId = rootIdOf(comment)
    if (rootId !== comment.id) threads.get(rootId)?.replies.push(comment)
  }
  return [...threads.values()]
}
