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
