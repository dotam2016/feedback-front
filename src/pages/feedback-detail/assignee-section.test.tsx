import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { AssigneeSection } from './assignee-section'
import type { FeedbackAssignee } from '@/types/feedback'

const ASSIGNEES: FeedbackAssignee[] = [
  { feedbackId: 'feedback-1', developerId: 'dev-1', createdAt: '2026-01-01T00:00:00.000Z' },
]

const LOOKUP_RESULT = [{ id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null }]

const ACTIVE_DEVELOPERS = [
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
  {
    id: 'dev-2',
    username: 'dev2',
    email: 'dev2@example.com',
    name: 'Dev Two',
    role: 'developer',
    accountStatus: 'active',
    avatarUrl: null,
    mustChangePassword: false,
    createdAt: '',
  },
]

function renderSection(props: { assignees?: FeedbackAssignee[]; canManage?: boolean } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <AssigneeSection
        feedbackId="feedback-1"
        assignees={props.assignees ?? ASSIGNEES}
        canManage={props.canManage ?? true}
      />
    </QueryClientProvider>,
  )
}

describe('AssigneeSection', () => {
  it('shows resolved assignee names in view mode', async () => {
    server.use(http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)))
    renderSection()

    expect(await screen.findByText('Dev One')).toBeInTheDocument()
  })

  it('shows an empty-state message and skips the lookup request when there are no assignees', async () => {
    // No /users/lookup handler registered — onUnhandledRequest: 'error' in
    // src/test/setup.ts fails the test if the component fires a request anyway.
    renderSection({ assignees: [] })

    expect(await screen.findByText('Chưa gán ai.')).toBeInTheDocument()
  })

  it('only shows the edit control when canManage is true', async () => {
    server.use(http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)))
    renderSection({ canManage: false })

    await screen.findByText('Dev One')
    expect(screen.queryByRole('button', { name: 'Sửa người phụ trách' })).not.toBeInTheDocument()
  })

  it('lets a manager toggle developers and save, sending the right assign/unassign calls', async () => {
    const calls: string[] = []
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)),
      http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(ACTIVE_DEVELOPERS)),
      http.delete(`${api.defaults.baseURL}/feedbacks/feedback-1/assignees/dev-1`, () => {
        calls.push('unassign:dev-1')
        return HttpResponse.json({ success: true })
      }),
      http.post(`${api.defaults.baseURL}/feedbacks/feedback-1/assignees`, async ({ request }) => {
        const body = (await request.json()) as { developerId: string }
        calls.push(`assign:${body.developerId}`)
        return HttpResponse.json({ success: true }, { status: 201 })
      }),
    )
    const user = userEvent.setup()
    renderSection()
    await screen.findByText('Dev One')

    await user.click(screen.getByRole('button', { name: 'Sửa người phụ trách' }))
    await user.click(await screen.findByLabelText('Dev One'))
    await user.click(screen.getByLabelText('Dev Two'))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument(),
    )
    expect(calls).toEqual(['unassign:dev-1', 'assign:dev-2'])
  })

  it('shows an inline error and stays in edit mode when a save call fails', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)),
      http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(ACTIVE_DEVELOPERS)),
      http.delete(`${api.defaults.baseURL}/feedbacks/feedback-1/assignees/dev-1`, () =>
        HttpResponse.json(
          {
            statusCode: 403,
            error: 'Forbidden',
            message: 'Bạn không có quyền thực hiện thao tác này.',
          },
          { status: 403 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderSection()
    await screen.findByText('Dev One')

    await user.click(screen.getByRole('button', { name: 'Sửa người phụ trách' }))
    await user.click(await screen.findByLabelText('Dev One'))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(
      await screen.findByText('Bạn không có quyền thực hiện thao tác này.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument()
  })

  it('discards changes and calls no API when cancel is clicked', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)),
      http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(ACTIVE_DEVELOPERS)),
      // Deliberately no POST/DELETE assignee handlers — a request would fail
      // this test via onUnhandledRequest: 'error'.
    )
    const user = userEvent.setup()
    renderSection()
    await screen.findByText('Dev One')

    await user.click(screen.getByRole('button', { name: 'Sửa người phụ trách' }))
    await user.click(await screen.findByLabelText('Dev Two'))
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))

    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()
    expect(await screen.findByText('Dev One')).toBeInTheDocument()
  })
})
