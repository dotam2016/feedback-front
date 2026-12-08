import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { userService } from './user.service'
import { notificationService } from './notification.service'
import { storageCleanupService } from './storage-cleanup.service'
import { commentService } from './comment.service'
import { permissionSettingsService } from './permission-settings.service'

const url = (path: string) => `${api.defaults.baseURL}${path}`

describe('userService (admin + self)', () => {
  it('passes the status filter as a query param', async () => {
    let captured: URL | undefined
    server.use(
      http.get(url('/users'), ({ request }) => {
        captured = new URL(request.url)
        return HttpResponse.json([])
      }),
    )
    await userService.list('temporarily_locked')
    expect(captured?.searchParams.get('status')).toBe('temporarily_locked')
  })

  it('creates, unlocks and resets via the right routes', async () => {
    const calls: string[] = []
    server.use(
      http.post(url('/users'), async ({ request }) => {
        calls.push(`POST /users ${JSON.stringify(await request.json())}`)
        return HttpResponse.json({ id: 'u1' })
      }),
      http.post(url('/users/u1/unlock'), () => {
        calls.push('unlock')
        return HttpResponse.json({ id: 'u1' })
      }),
      http.post(url('/users/u1/reset-password'), () => {
        calls.push('reset')
        return HttpResponse.json({ id: 'u1' })
      }),
    )
    await userService.create({
      username: 'HV1',
      email: 'a@b.c',
      role: 'reviewer',
    })
    await userService.unlock('u1')
    await userService.resetPassword('u1')
    expect(calls).toEqual([
      'POST /users {"username":"HV1","email":"a@b.c","role":"reviewer"}',
      'unlock',
      'reset',
    ])
  })

  it('reads and patches /users/me', async () => {
    server.use(
      http.get(url('/users/me'), () =>
        HttpResponse.json({ id: 'me', name: 'Me' }),
      ),
      http.patch(url('/users/me'), async ({ request }) =>
        HttpResponse.json(await request.json()),
      ),
    )
    expect((await userService.getMe()).name).toBe('Me')
    expect(await userService.updateMe({ name: 'New' })).toEqual({ name: 'New' })
  })
})

describe('permissionSettingsService.update', () => {
  it('PATCHes the partial payload', async () => {
    server.use(
      http.patch(url('/settings/permissions'), async ({ request }) =>
        HttpResponse.json(await request.json()),
      ),
    )
    expect(
      await permissionSettingsService.update({
        allowDeveloperUpdateStatus: false,
      }),
    ).toEqual({
      allowDeveloperUpdateStatus: false,
    })
  })
})

describe('notificationService', () => {
  it('sends unread=true only when asked', async () => {
    const queries: (string | null)[] = []
    server.use(
      http.get(url('/notifications'), ({ request }) => {
        queries.push(new URL(request.url).searchParams.get('unread'))
        return HttpResponse.json([])
      }),
    )
    await notificationService.list()
    await notificationService.list({ unreadOnly: true })
    expect(queries).toEqual([null, 'true'])
  })

  it('marks one / all as read', async () => {
    server.use(
      http.patch(url('/notifications/n1/read'), () =>
        HttpResponse.json({ id: 'n1', isRead: true }),
      ),
      http.post(url('/notifications/read-all'), () =>
        HttpResponse.json({ count: 3 }),
      ),
    )
    expect((await notificationService.markRead('n1')).isRead).toBe(true)
    expect(await notificationService.markAllRead()).toEqual({ count: 3 })
  })
})

describe('storageCleanupService', () => {
  it('previews with query params and confirms with a JSON body (backend reads @Body on confirm)', async () => {
    let previewUrl: URL | undefined
    let confirmBody: unknown
    server.use(
      http.get(url('/storage-cleanup/preview'), ({ request }) => {
        previewUrl = new URL(request.url)
        return HttpResponse.json([])
      }),
      http.post(url('/storage-cleanup/confirm'), async ({ request }) => {
        confirmBody = await request.json()
        return HttpResponse.json({ count: 0, deletedIds: [], failedIds: [] })
      }),
    )
    await storageCleanupService.preview({
      olderThanDays: '30',
      feedbackStatus: 'closed',
    })
    await storageCleanupService.confirm({
      olderThanDays: '30',
      feedbackStatus: 'closed',
    })
    expect(previewUrl?.searchParams.get('olderThanDays')).toBe('30')
    expect(previewUrl?.searchParams.get('feedbackStatus')).toBe('closed')
    expect(confirmBody).toEqual({
      olderThanDays: '30',
      feedbackStatus: 'closed',
    })
  })
})

describe('commentService.uploadAttachment', () => {
  it('posts multipart form data with the file under "file"', async () => {
    let rawBody = ''
    let contentType: string | null = null
    server.use(
      http.post(url('/feedbacks/f1/attachments'), async ({ request }) => {
        contentType = request.headers.get('content-type')
        // jsdom's File isn't undici's File, so inspect the raw multipart body instead of formData().
        rawBody = await request.text()
        return HttpResponse.json({ id: 'a1', fileUrl: 'https://x/y.png' })
      }),
    )
    const file = new File(['x'], 'shot.png', { type: 'image/png' })
    const attachment = await commentService.uploadAttachment('f1', file)
    expect(attachment.id).toBe('a1')
    expect(contentType).toMatch(/^multipart\/form-data; boundary=/)
    expect(rawBody).toContain('name="file"')
  })
})
