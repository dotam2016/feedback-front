import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { feedbackService } from './feedback.service'
import { issueService } from './issue.service'

describe('feedbackService.list', () => {
  it('sends only the provided filter as a query param', async () => {
    let capturedUrl: URL | undefined
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks`, ({ request }) => {
        capturedUrl = new URL(request.url)
        return HttpResponse.json([])
      }),
    )

    await feedbackService.list({ status: 'open' })

    expect(capturedUrl?.searchParams.get('status')).toBe('open')
    expect(capturedUrl?.searchParams.has('priority')).toBe(false)
  })

  it('omits both filters entirely when neither is provided', async () => {
    let capturedUrl: URL | undefined
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks`, ({ request }) => {
        capturedUrl = new URL(request.url)
        return HttpResponse.json([])
      }),
    )

    await feedbackService.list({})

    expect(capturedUrl?.search).toBe('')
  })
})

describe('issueService.list', () => {
  it('fetches the full issue list with no query params', async () => {
    server.use(http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json([{ id: '1' }])))

    const issues = await issueService.list()

    expect(issues).toEqual([{ id: '1' }])
  })
})

describe('feedbackService.create', () => {
  it('posts the payload and returns the created feedback', async () => {
    const created = {
      id: 'f1',
      issueId: 'issue-1',
      reviewerId: 'r1',
      title: 'New feedback',
      description: '',
      status: 'open',
      priority: 'medium',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      closedAt: null,
    }
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ issueId: 'issue-1', title: 'New feedback', priority: 'medium' })
        return HttpResponse.json(created, { status: 201 })
      }),
    )

    const feedback = await feedbackService.create({
      issueId: 'issue-1',
      title: 'New feedback',
      priority: 'medium',
    })

    expect(feedback).toEqual(created)
  })
})

describe('issueService.create', () => {
  it('posts the payload and returns the created issue', async () => {
    const created = {
      id: 'issue-1',
      repoId: 'repo-1',
      issueUrl: null,
      issueTitle: 'New issue',
      issueIid: null,
      issueCreatedAt: null,
      issueStatus: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    server.use(
      http.post(`${api.defaults.baseURL}/issues`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ repoId: 'repo-1', issueTitle: 'New issue' })
        return HttpResponse.json(created, { status: 201 })
      }),
    )

    const issue = await issueService.create({ repoId: 'repo-1', issueTitle: 'New issue' })

    expect(issue).toEqual(created)
  })
})

describe('feedbackService.getById', () => {
  it('fetches a single feedback by id', async () => {
    const feedback = {
      id: 'f1',
      issueId: 'issue-1',
      reviewerId: 'r1',
      title: 'Feedback 1',
      description: null,
      status: 'open',
      priority: 'medium',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      closedAt: null,
    }
    server.use(http.get(`${api.defaults.baseURL}/feedbacks/f1`, () => HttpResponse.json(feedback)))

    const result = await feedbackService.getById('f1')

    expect(result).toEqual(feedback)
  })
})

describe('feedbackService.update', () => {
  it('patches the payload and returns the updated feedback', async () => {
    const updated = {
      id: 'f1',
      issueId: 'issue-1',
      reviewerId: 'r1',
      title: 'Updated title',
      description: null,
      status: 'in_progress',
      priority: 'medium',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      closedAt: null,
    }
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/f1`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ title: 'Updated title', status: 'in_progress' })
        return HttpResponse.json(updated)
      }),
    )

    const result = await feedbackService.update('f1', {
      title: 'Updated title',
      status: 'in_progress',
    })

    expect(result).toEqual(updated)
  })
})

describe('issueService.getById', () => {
  it('fetches a single issue by id', async () => {
    const issue = {
      id: 'issue-1',
      repoId: 'repo-1',
      issueUrl: null,
      issueTitle: 'Issue 1',
      issueIid: null,
      issueCreatedAt: null,
      issueStatus: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    server.use(http.get(`${api.defaults.baseURL}/issues/issue-1`, () => HttpResponse.json(issue)))

    const result = await issueService.getById('issue-1')

    expect(result).toEqual(issue)
  })
})

describe('feedbackService.assignDeveloper', () => {
  it('posts the developerId to the assignees endpoint', async () => {
    let capturedBody: unknown
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks/f1/assignees`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json({ success: true }, { status: 201 })
      }),
    )

    await feedbackService.assignDeveloper('f1', 'dev-1')

    expect(capturedBody).toEqual({ developerId: 'dev-1' })
  })
})

describe('feedbackService.unassignDeveloper', () => {
  it('sends a DELETE to the assignee endpoint for the given developer', async () => {
    let called = false
    server.use(
      http.delete(`${api.defaults.baseURL}/feedbacks/f1/assignees/dev-1`, () => {
        called = true
        return HttpResponse.json({ success: true })
      }),
    )

    await feedbackService.unassignDeveloper('f1', 'dev-1')

    expect(called).toBe(true)
  })
})
