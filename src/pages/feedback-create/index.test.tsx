import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { FeedbackCreatePage } from './index'

const ISSUES = [
  {
    id: 'issue-1',
    repoId: 'repo-1',
    issueUrl: null,
    issueTitle: 'Existing issue',
    issueIid: null,
    issueCreatedAt: null,
    issueStatus: null,
    createdAt: '',
    updatedAt: '',
  },
]
const REPOSITORIES = [
  {
    id: 'repo-1',
    name: 'existing-repo',
    gitlabProjectUrl: null,
    description: null,
    createdAt: '',
    updatedAt: '',
  },
]
const USERS = [
  {
    id: 'dev-1',
    username: 'dev1',
    email: 'dev1@example.com',
    name: 'Dev One',
    role: 'developer',
    accountStatus: 'active',
    avatarUrl: null,
    mustChangePassword: false,
    createdAt: '',
  },
]

function mockReferenceData() {
  server.use(
    http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json(ISSUES)),
    http.get(`${api.defaults.baseURL}/repositories`, () => HttpResponse.json(REPOSITORIES)),
    http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(USERS)),
  )
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/feedbacks/new']}>
        <Routes>
          <Route path="/feedbacks/new" element={<FeedbackCreatePage />} />
          <Route path="/feedbacks" element={<div>Feedbacks list page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('FeedbackCreatePage', () => {
  it('redirects away when the current user is not a reviewer', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-x', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData()
    renderPage()

    expect(await screen.findByText('Feedbacks list page')).toBeInTheDocument()
  })

  it('shows validation errors when submitting with the default (existing issue, no selection) state', async () => {
    mockReferenceData()
    const user = userEvent.setup()
    renderPage()
    await screen.findByLabelText('Tiêu đề feedback')

    await user.type(screen.getByLabelText('Tiêu đề feedback'), 'A title')
    await user.click(screen.getByRole('button', { name: 'Tạo feedback' }))

    expect(await screen.findByText('Vui lòng chọn issue')).toBeInTheDocument()
  })

  it('switching to "Issue mới" reveals the repository and new-issue fields', async () => {
    mockReferenceData()
    const user = userEvent.setup()
    renderPage()
    await screen.findByLabelText('Tiêu đề feedback')

    expect(screen.queryByLabelText('Tiêu đề issue')).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Issue mới'))

    expect(screen.getByLabelText('Tiêu đề issue')).toBeInTheDocument()
    expect(screen.getByText('Repository có sẵn')).toBeInTheDocument()
  })

  it('creates a feedback against an existing issue and navigates back to the list', async () => {
    mockReferenceData()
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        const body = (await request.json()) as { issueId: string; title: string }
        expect(body.issueId).toBe('issue-1')
        expect(body.title).toBe('My new feedback')
        return HttpResponse.json(
          {
            id: 'feedback-1',
            issueId: body.issueId,
            reviewerId: 'r1',
            title: body.title,
            description: '',
            status: 'open',
            priority: 'medium',
            createdAt: '',
            updatedAt: '',
            closedAt: null,
          },
          { status: 201 },
        )
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByLabelText('Tiêu đề feedback')

    await user.click(screen.getByRole('combobox', { name: 'Chọn issue' }))
    await user.click(await screen.findByRole('option', { name: /Existing issue/ }))
    await user.type(screen.getByLabelText('Tiêu đề feedback'), 'My new feedback')
    await user.click(screen.getByRole('button', { name: 'Tạo feedback' }))

    expect(await screen.findByText('Feedbacks list page')).toBeInTheDocument()
  })
})
