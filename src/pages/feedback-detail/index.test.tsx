import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import type { Feedback } from '@/types/feedback'
import { FeedbackDetailPage } from './index'

const FEEDBACK: Feedback = {
  id: 'feedback-1',
  issueId: 'issue-1',
  reviewerId: 'reviewer-1',
  title: 'Original title',
  description: 'Original description',
  status: 'open',
  priority: 'medium',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  closedAt: null,
  assignees: [],
}
const ISSUE = {
  id: 'issue-1',
  repoId: 'repo-1',
  issueUrl: null,
  issueTitle: 'Issue title',
  issueIid: null,
  issueCreatedAt: null,
  issueStatus: null,
  createdAt: '',
  updatedAt: '',
}
const REPOSITORY = {
  id: 'repo-1',
  name: 'test-repo',
  gitlabProjectUrl: null,
  description: null,
  createdAt: '',
  updatedAt: '',
}
const USERS = [
  {
    id: 'reviewer-1',
    username: 'reviewer1',
    email: 'reviewer1@example.com',
    name: 'Reviewer One',
    role: 'reviewer',
    accountStatus: 'active',
    avatarUrl: null,
    mustChangePassword: false,
    createdAt: '',
  },
]
const PERMISSION_SETTINGS = {
  id: 'settings-1',
  developerFeedbackVisibility: 'assigned_only',
  allowDeveloperViewDeveloperList: false,
  allowDeveloperUpdateStatus: true,
  updatedBy: 'reviewer-1',
  updatedAt: '',
}

function mockReferenceData(feedback = FEEDBACK) {
  server.use(
    http.get(`${api.defaults.baseURL}/feedbacks/feedback-1`, () => HttpResponse.json(feedback)),
    http.get(`${api.defaults.baseURL}/issues/issue-1`, () => HttpResponse.json(ISSUE)),
    http.get(`${api.defaults.baseURL}/repositories/repo-1`, () => HttpResponse.json(REPOSITORY)),
    http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(USERS)),
    http.get(`${api.defaults.baseURL}/settings/permissions`, () =>
      HttpResponse.json(PERMISSION_SETTINGS),
    ),
  )
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/feedbacks/feedback-1']}>
        <Routes>
          <Route path="/feedbacks/:feedbackId" element={<FeedbackDetailPage />} />
          <Route path="/feedbacks" element={<div>Feedbacks list page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('FeedbackDetailPage', () => {
  it('shows feedback details and the edit button for a reviewer', async () => {
    mockReferenceData()
    renderPage()

    expect(await screen.findByText('Original title')).toBeInTheDocument()
    expect(screen.getByText('Original description')).toBeInTheDocument()
    expect(screen.getByText('Mở')).toBeInTheDocument()
    expect(screen.getByText('Trung bình')).toBeInTheDocument()
    expect(await screen.findByText('Issue title')).toBeInTheDocument()
    expect(await screen.findByText('test-repo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chỉnh sửa' })).toBeInTheDocument()
  })

  it('lets a reviewer edit all fields and shows the updated view after saving', async () => {
    mockReferenceData()
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/feedback-1`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({
          title: 'Updated title',
          description: 'Original description',
          status: 'in_progress',
          priority: 'high',
        })
        return HttpResponse.json({
          ...FEEDBACK,
          ...(body as object),
          updatedAt: '2026-01-02T00:00:00.000Z',
        })
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Original title')

    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    const titleInput = screen.getByLabelText('Tiêu đề')
    await user.clear(titleInput)
    await user.type(titleInput, 'Updated title')
    await user.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    await user.click(screen.getByRole('option', { name: 'Đang xử lý' }))
    await user.click(screen.getByRole('combobox', { name: 'Độ ưu tiên' }))
    await user.click(screen.getByRole('option', { name: 'Cao' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Updated title')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()
  })

  it('lets a developer with permission edit only the status', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-1', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData()
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/feedback-1`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ status: 'resolved' })
        return HttpResponse.json({ ...FEEDBACK, status: 'resolved' })
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Original title')

    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    expect(screen.queryByLabelText('Tiêu đề')).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    await user.click(screen.getByRole('option', { name: 'Đã giải quyết' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument(),
    )
  })

  it('hides the edit button for a developer when status updates are disabled', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-1', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData()
    server.use(
      http.get(`${api.defaults.baseURL}/settings/permissions`, () =>
        HttpResponse.json({ ...PERMISSION_SETTINGS, allowDeveloperUpdateStatus: false }),
      ),
    )
    renderPage()

    await screen.findByText('Original title')
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa' })).not.toBeInTheDocument()
  })

  it('shows a permission-denied message and nothing else on a 403', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks/feedback-1`, () =>
        HttpResponse.json(
          {
            message: 'Bạn không có quyền truy cập feedback này.',
            error: 'Forbidden',
            statusCode: 403,
          },
          { status: 403 },
        ),
      ),
    )
    renderPage()

    expect(
      await screen.findByText('Bạn không có quyền truy cập feedback này.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Original title')).not.toBeInTheDocument()
  })

  it('shows an inline error and stays in edit mode when saving is rejected', async () => {
    mockReferenceData()
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/feedback-1`, () =>
        HttpResponse.json(
          {
            message: 'Bạn chưa được assign vào feedback này.',
            error: 'Forbidden',
            statusCode: 403,
          },
          { status: 403 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Original title')

    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Bạn chưa được assign vào feedback này.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument()
  })

  it('renders the assignee section with resolved names and a Reviewer-only edit control', async () => {
    mockReferenceData({
      ...FEEDBACK,
      assignees: [{ feedbackId: 'feedback-1', developerId: 'dev-1', createdAt: '' }],
    })
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () =>
        HttpResponse.json([{ id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null }]),
      ),
    )
    renderPage()

    expect(await screen.findByText('Dev One')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sửa người phụ trách' })).toBeInTheDocument()
  })

  it('does not crash and keeps the assignee section after saving when the PATCH response omits assignees (real backend shape)', async () => {
    mockReferenceData()
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/feedback-1`, async ({ request }) => {
        const body = (await request.json()) as {
          title: string
          description: string
          status: string
          priority: string
        }
        // Deliberately built as an explicit object with NO `assignees` key —
        // this mirrors the real backend, whose PATCH /feedbacks/:id handler
        // does not `include: { assignees: true }` on the Prisma update,
        // unlike GET. Spreading FEEDBACK here (as the other PATCH tests in
        // this file do) would leak `assignees` back in and hide the bug.
        return HttpResponse.json({
          id: FEEDBACK.id,
          issueId: FEEDBACK.issueId,
          reviewerId: FEEDBACK.reviewerId,
          title: body.title,
          description: body.description,
          status: body.status,
          priority: body.priority,
          createdAt: FEEDBACK.createdAt,
          updatedAt: '2026-01-02T00:00:00.000Z',
          closedAt: FEEDBACK.closedAt,
        })
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Original title')
    expect(await screen.findByText('Chưa gán ai.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    const titleInput = screen.getByLabelText('Tiêu đề')
    await user.clear(titleInput)
    await user.type(titleInput, 'Updated title')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Updated title')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()
    expect(screen.getByText('Người phụ trách')).toBeInTheDocument()
    expect(screen.getByText('Chưa gán ai.')).toBeInTheDocument()
  })

  it('hides the assignee edit control for a developer', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-1', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData({ ...FEEDBACK, assignees: [] })
    renderPage()

    await screen.findByText('Original title')
    expect(screen.getByText('Chưa gán ai.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sửa người phụ trách' })).not.toBeInTheDocument()
  })
})
