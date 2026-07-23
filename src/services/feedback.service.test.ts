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
