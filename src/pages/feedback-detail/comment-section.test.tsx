import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { CommentSection } from './comment-section'

const url = (path: string) => `${api.defaults.baseURL}${path}`

const COMMENT = {
  id: 'c1',
  feedbackId: 'f1',
  authorId: 'test-reviewer-id',
  commentNo: 1,
  parentId: null as string | null,
  body: 'Hello `highlighted` world',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null as string | null,
  attachments: [],
}

function mockCommon(comments = [COMMENT]) {
  server.use(
    http.get(url('/feedbacks/f1/comments'), () => HttpResponse.json(comments)),
    http.get(url('/users/lookup'), () =>
      HttpResponse.json([
        {
          id: 'test-reviewer-id',
          name: 'Rev One',
          role: 'reviewer',
          avatarUrl: null,
        },
      ]),
    ),
  )
}

describe('CommentSection', () => {
  it('lists comments with the author name and renders inline code as <code>', async () => {
    mockCommon()
    renderWithProviders(<CommentSection feedbackId="f1" />)

    expect(await screen.findByText('Rev One')).toBeInTheDocument()
    expect(screen.getByText('highlighted').tagName).toBe('CODE')
  })

  it('does not render raw HTML from a comment body (sanitized)', async () => {
    mockCommon([
      { ...COMMENT, body: 'hi <script>window.__xss = 1</script><b>bold</b>' },
    ])
    const { container } = renderWithProviders(
      <CommentSection feedbackId="f1" />,
    )

    await screen.findByText('Rev One')
    expect(container.querySelector('script')).toBeNull()
  })

  it('scrolls to and highlights the comment named in ?commentId=', async () => {
    mockCommon()
    const scrollSpy = vi.spyOn(window.HTMLElement.prototype, 'scrollIntoView')
    renderWithProviders(
      <CommentSection feedbackId="f1" />,
      '/feedbacks/f1?commentId=c1',
    )

    await waitFor(() => expect(scrollSpy).toHaveBeenCalled())
    expect(document.getElementById('comment-c1')).toHaveClass(
      'comment-highlight',
    )
    scrollSpy.mockRestore()
  })

  it('copies the full permalink', async () => {
    mockCommon()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    renderWithProviders(<CommentSection feedbackId="f1" />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Copy link bình luận' }),
    )

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/feedbacks/f1?commentId=c1`,
    )
  })

  it('shows edit/delete for the author and reviewer, and posts a new comment', async () => {
    mockCommon()
    let posted: unknown
    server.use(
      http.post(url('/feedbacks/f1/comments'), async ({ request }) => {
        posted = await request.json()
        return HttpResponse.json({ ...COMMENT, id: 'c2' }, { status: 201 })
      }),
    )
    renderWithProviders(<CommentSection feedbackId="f1" />)
    await screen.findByText('Rev One')
    // /auth/me (reviewer, sub test-reviewer-id) resolves async → author actions appear.
    expect(
      await screen.findByRole('button', { name: 'Sửa' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xoá' })).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Nội dung bình luận'), 'new one')
    await userEvent.click(screen.getByRole('button', { name: 'Gửi bình luận' }))

    await waitFor(() => expect(posted).toEqual({ body: 'new one' }))
  })

  it('uploads a pasted image, inserts its markdown and links the attachment on submit', async () => {
    mockCommon()
    let posted: unknown
    server.use(
      http.post(url('/feedbacks/f1/attachments'), () =>
        HttpResponse.json(
          {
            id: 'att-1',
            fileUrl: 'https://cdn.test/shot.png',
            mimeType: 'image/png',
          },
          { status: 201 },
        ),
      ),
      http.post(url('/feedbacks/f1/comments'), async ({ request }) => {
        posted = await request.json()
        return HttpResponse.json({ ...COMMENT, id: 'c2' }, { status: 201 })
      }),
    )
    renderWithProviders(<CommentSection feedbackId="f1" />)
    const textarea = await screen.findByLabelText('Nội dung bình luận')

    const file = new File(['x'], 'shot.png', { type: 'image/png' })
    fireEvent.paste(textarea, { clipboardData: { files: [file] } })

    await waitFor(() =>
      expect(textarea).toHaveValue('![shot.png](https://cdn.test/shot.png)'),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Gửi bình luận' }))
    await waitFor(() =>
      expect(posted).toEqual({
        body: '![shot.png](https://cdn.test/shot.png)',
        attachmentIds: ['att-1'],
      }),
    )
  })

  it('switches between Write and Preview and inserts toolbar syntax', async () => {
    mockCommon()
    renderWithProviders(<CommentSection feedbackId="f1" />)
    const textarea = await screen.findByLabelText('Nội dung bình luận')

    await userEvent.click(screen.getByRole('button', { name: 'Inline code' }))
    expect(textarea).toHaveValue('`code`')

    await userEvent.click(screen.getByRole('tab', { name: 'Preview' }))
    expect(
      screen.queryByLabelText('Nội dung bình luận'),
    ).not.toBeInTheDocument()
    expect(
      screen.getAllByText('code').some((el) => el.tagName === 'CODE'),
    ).toBe(true)
  })
})

describe('CommentSection replies', () => {
  const REPLY = { ...COMMENT, id: 'c2', parentId: 'c1', body: 'a reply' }

  it('shows replies indented under their parent', async () => {
    mockCommon([COMMENT, REPLY])
    renderWithProviders(<CommentSection feedbackId="f1" />)

    const list = await screen.findByRole('list', { name: 'Trả lời' })
    expect(list).toHaveTextContent('a reply')
    expect(screen.getByRole('heading', { name: 'Bình luận (2)' })).toBeInTheDocument()
  })

  it('renders a deleted root as a placeholder with no actions, replies kept and repliable', async () => {
    const tombstone = { ...COMMENT, deletedAt: '2026-01-02T00:00:00.000Z', body: '' }
    mockCommon([tombstone, REPLY])
    const posted: unknown[] = []
    server.use(
      http.post(url('/feedbacks/f1/comments'), async ({ request }) => {
        posted.push(await request.json())
        return HttpResponse.json({ ...COMMENT, id: 'c3' }, { status: 201 })
      }),
    )
    renderWithProviders(<CommentSection feedbackId="f1" />)

    expect(await screen.findByText('Bình luận đã bị xóa')).toBeInTheDocument()
    expect(screen.getByText('a reply')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Bình luận (1)' })).toBeInTheDocument()
    // Only the reply has a Trả lời button; the tombstone has none.
    const replyButtons = screen.getAllByRole('button', { name: 'Trả lời' })
    expect(replyButtons).toHaveLength(1)

    await userEvent.click(replyButtons[0])
    await userEvent.type(screen.getAllByLabelText('Nội dung bình luận')[0], 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Gửi trả lời' }))
    await waitFor(() => expect(posted).toEqual([{ body: 'x', parentId: 'c1' }]))
  })

  it('posts a reply with the parent id, from a reply to a reply too', async () => {
    mockCommon([COMMENT, REPLY])
    const posted: unknown[] = []
    server.use(
      http.post(url('/feedbacks/f1/comments'), async ({ request }) => {
        posted.push(await request.json())
        return HttpResponse.json({ ...COMMENT, id: 'c3' }, { status: 201 })
      }),
    )
    renderWithProviders(<CommentSection feedbackId="f1" />)
    await screen.findByText('a reply')

    // Replying to the reply (second "Trả lời") attaches to the root thread.
    await userEvent.click(screen.getAllByRole('button', { name: 'Trả lời' })[1])
    await userEvent.type(screen.getAllByLabelText('Nội dung bình luận')[0], 'nested')
    await userEvent.click(screen.getByRole('button', { name: 'Gửi trả lời' }))

    await waitFor(() => expect(posted).toEqual([{ body: 'nested', parentId: 'c1' }]))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Gửi trả lời' })).toBeNull(),
    )
  })

  it('cancels a reply without posting', async () => {
    mockCommon()
    renderWithProviders(<CommentSection feedbackId="f1" />)
    await screen.findByText('Rev One')

    await userEvent.click(screen.getByRole('button', { name: 'Trả lời' }))
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('button', { name: 'Gửi trả lời' })).toBeNull()
  })

  it('collapses and expands long threads', async () => {
    const replies = [1, 2, 3, 4].map((n) => ({
      ...REPLY,
      id: `r${n}`,
      body: `reply ${n}`,
    }))
    mockCommon([COMMENT, ...replies])
    renderWithProviders(<CommentSection feedbackId="f1" />)
    await screen.findByText('reply 1')

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn trả lời' }))
    expect(screen.queryByText('reply 1')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Hiện 4 trả lời' }))
    expect(screen.getByText('reply 4')).toBeInTheDocument()
  })
})

describe('@mention highlighting', () => {
  it('highlights @username in text but not in code or emails', async () => {
    mockCommon([
      { ...COMMENT, body: 'cc @HV0035 and `@incode` mail a@b.com' },
    ])
    const { container } = renderWithProviders(<CommentSection feedbackId="f1" />)
    await screen.findByText('Rev One')

    const mentions = [...container.querySelectorAll('.mention')].map((el) => el.textContent)
    expect(mentions).toEqual(['@HV0035'])
  })
})
