import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { FeedbacksPage } from './index'

const FEEDBACKS = [
  {
    id: 'f1',
    issueId: 'i1',
    reviewerId: 'r1',
    title: 'Unhandled null check',
    description: 'desc',
    status: 'open',
    priority: 'high',
    createdAt: '2026-07-22T08:39:17.801Z',
    updatedAt: '2026-07-22T08:39:17.801Z',
    closedAt: null,
  },
  {
    id: 'f2',
    issueId: 'i2',
    reviewerId: 'r1',
    title: 'Fix crash on logout',
    description: 'desc',
    status: 'closed',
    priority: 'low',
    createdAt: '2026-07-21T08:39:17.801Z',
    updatedAt: '2026-07-21T08:39:17.801Z',
    closedAt: '2026-07-22T08:39:17.801Z',
  },
]

const ISSUES = [
  {
    id: 'i1',
    repoId: 'repo1',
    issueUrl: 'https://gitlab.example/1',
    issueTitle: 'Fix login redirect loop',
    issueIid: '42',
    issueCreatedAt: null,
    issueStatus: 'opened',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'i2',
    repoId: 'repo1',
    issueUrl: 'https://gitlab.example/2',
    issueTitle: 'Logout button crashes',
    issueIid: '43',
    issueCreatedAt: null,
    issueStatus: 'opened',
    createdAt: '',
    updatedAt: '',
  },
]

function mockEndpoints() {
  server.use(
    http.get(`${api.defaults.baseURL}/feedbacks`, ({ request }) => {
      const url = new URL(request.url)
      const status = url.searchParams.get('status')
      const filtered = status ? FEEDBACKS.filter((f) => f.status === status) : FEEDBACKS
      return HttpResponse.json(filtered)
    }),
    http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json(ISSUES)),
  )
}

function renderPage(initialEntry = '/feedbacks') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/feedbacks" element={<FeedbacksPage />} />
          <Route path="/feedbacks/:feedbackId" element={<div>Detail page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('FeedbacksPage', () => {
  it('renders feedback rows with resolved issue titles and labeled status/priority', async () => {
    mockEndpoints()
    renderPage()

    expect(await screen.findByText('Unhandled null check')).toBeInTheDocument()
    expect(screen.getByText('Fix login redirect loop')).toBeInTheDocument()
    expect(screen.getByText('Mở')).toBeInTheDocument()
    expect(screen.getByText('Cao')).toBeInTheDocument()
  })

  it('reads the status filter from the URL on load and requests only matching feedbacks', async () => {
    mockEndpoints()
    renderPage('/feedbacks?status=closed')

    expect(await screen.findByText('Fix crash on logout')).toBeInTheDocument()
    expect(screen.queryByText('Unhandled null check')).not.toBeInTheDocument()
  })

  it('updates the URL and the table when the status filter changes', async () => {
    mockEndpoints()
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Unhandled null check')

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    await user.click(await screen.findByRole('option', { name: 'Đã đóng' }))

    await waitFor(() => {
      expect(screen.queryByText('Unhandled null check')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Fix crash on logout')).toBeInTheDocument()
  })

  it('shows the empty state when there is no feedback', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks`, () => HttpResponse.json([])),
      http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json([])),
    )
    renderPage()

    expect(await screen.findByText('Không có feedback nào phù hợp.')).toBeInTheDocument()
  })

  it('shows the fallback error message when the backend is unreachable', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks`, () => HttpResponse.error()),
      http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json([])),
    )
    renderPage()

    expect(await screen.findByText('Không tải được danh sách feedback.')).toBeInTheDocument()
  })

  it('navigates to the feedback detail page when a row is clicked', async () => {
    mockEndpoints()
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Unhandled null check')

    await user.click(screen.getByText('Unhandled null check'))

    expect(await screen.findByText('Detail page')).toBeInTheDocument()
  })

  it('shows the "+ Tạo feedback" button for a reviewer', async () => {
    mockEndpoints()
    renderPage()

    expect(await screen.findByRole('button', { name: 'Tạo feedback' })).toBeInTheDocument()
  })

  it('hides the "+ Tạo feedback" button for a developer', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-x', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockEndpoints()
    renderPage()
    await screen.findByText('Unhandled null check')

    expect(screen.queryByRole('button', { name: 'Tạo feedback' })).not.toBeInTheDocument()
  })
})
