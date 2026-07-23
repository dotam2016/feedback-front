import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { useCreateFeedbackMutation } from './useFeedbacks'

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('useCreateFeedbackMutation', () => {
  it('creates a repository, then an issue under it, then the feedback, in that order', async () => {
    const calls: string[] = []
    server.use(
      http.post(`${api.defaults.baseURL}/repositories`, async ({ request }) => {
        calls.push('repositories')
        const body = (await request.json()) as { name: string }
        return HttpResponse.json(
          {
            id: 'repo-1',
            name: body.name,
            gitlabProjectUrl: null,
            description: null,
            createdAt: '',
            updatedAt: '',
          },
          { status: 201 },
        )
      }),
      http.post(`${api.defaults.baseURL}/issues`, async ({ request }) => {
        calls.push('issues')
        const body = (await request.json()) as { repoId: string; issueTitle: string }
        expect(body.repoId).toBe('repo-1')
        return HttpResponse.json(
          {
            id: 'issue-1',
            repoId: body.repoId,
            issueUrl: null,
            issueTitle: body.issueTitle,
            issueIid: null,
            issueCreatedAt: null,
            issueStatus: null,
            createdAt: '',
            updatedAt: '',
          },
          { status: 201 },
        )
      }),
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        calls.push('feedbacks')
        const body = (await request.json()) as { issueId: string }
        expect(body.issueId).toBe('issue-1')
        return HttpResponse.json(
          {
            id: 'feedback-1',
            issueId: body.issueId,
            reviewerId: 'r1',
            title: 'T',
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

    const { result } = renderHook(() => useCreateFeedbackMutation(), { wrapper: createWrapper() })

    result.current.mutate({
      issue: {
        mode: 'new',
        issueTitle: 'New issue',
        repository: { mode: 'new', name: 'New repo' },
      },
      title: 'T',
      priority: 'medium',
      assigneeIds: [],
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(calls).toEqual(['repositories', 'issues', 'feedbacks'])
    expect(result.current.data?.id).toBe('feedback-1')
  })

  it('calls only /feedbacks when the issue already exists, skipping repository/issue creation', async () => {
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        const body = (await request.json()) as { issueId: string }
        expect(body.issueId).toBe('existing-issue-1')
        return HttpResponse.json(
          {
            id: 'feedback-2',
            issueId: body.issueId,
            reviewerId: 'r1',
            title: 'T2',
            description: '',
            status: 'open',
            priority: 'low',
            createdAt: '',
            updatedAt: '',
            closedAt: null,
          },
          { status: 201 },
        )
      }),
    )
    // Deliberately no handlers registered for /repositories or /issues — if the
    // mutation incorrectly called either, onUnhandledRequest: 'error' (set
    // globally in src/test/setup.ts) makes the request throw, failing this test.

    const { result } = renderHook(() => useCreateFeedbackMutation(), { wrapper: createWrapper() })

    result.current.mutate({
      issue: { mode: 'existing', issueId: 'existing-issue-1' },
      title: 'T2',
      priority: 'low',
      assigneeIds: [],
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data?.id).toBe('feedback-2')
  })
})
