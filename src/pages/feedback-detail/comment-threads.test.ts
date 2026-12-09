import { describe, expect, it } from 'vitest'
import type { FeedbackComment } from '@/types/comment'
import { groupIntoThreads } from './comment-threads'

const c = (id: string, parentId: string | null = null): FeedbackComment => ({
  id,
  feedbackId: 'f1',
  authorId: 'u1',
  commentNo: null,
  parentId,
  body: id,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  deletedAt: null,
  attachments: [],
})

describe('groupIntoThreads', () => {
  it('returns no threads for an empty list', () => {
    expect(groupIntoThreads([])).toEqual([])
  })

  it('keeps top-level comments in order, each with no replies', () => {
    const threads = groupIntoThreads([c('a'), c('b')])
    expect(threads.map((t) => t.root.id)).toEqual(['a', 'b'])
    expect(threads.every((t) => t.replies.length === 0)).toBe(true)
  })

  it('groups replies under their parent in chronological order', () => {
    const threads = groupIntoThreads([c('a'), c('b'), c('r1', 'a'), c('r2', 'a'), c('r3', 'b')])
    expect(threads.map((t) => [t.root.id, t.replies.map((r) => r.id)])).toEqual([
      ['a', ['r1', 'r2']],
      ['b', ['r3']],
    ])
  })

  it('attaches a reply to a reply to the same thread', () => {
    const threads = groupIntoThreads([c('a'), c('r1', 'a'), c('r2', 'r1'), c('r3', 'r2')])
    expect(threads).toHaveLength(1)
    expect(threads[0].replies.map((r) => r.id)).toEqual(['r1', 'r2', 'r3'])
  })

  it('promotes a reply with a missing parent to its own thread', () => {
    const threads = groupIntoThreads([c('r1', 'gone')])
    expect(threads.map((t) => t.root.id)).toEqual(['r1'])
  })

  it('keeps a tombstone root with its replies as one thread', () => {
    const tombstone = { ...c('a'), deletedAt: '2026-01-02T00:00:00Z', body: '' }
    const threads = groupIntoThreads([tombstone, c('r1', 'a'), c('r2', 'r1')])
    expect(threads).toHaveLength(1)
    expect(threads[0].root.deletedAt).not.toBeNull()
    expect(threads[0].replies.map((r) => r.id)).toEqual(['r1', 'r2'])
  })

  it('does not loop on a cyclic parent chain', () => {
    expect(() => groupIntoThreads([c('a', 'b'), c('b', 'a')])).not.toThrow()
  })
})
