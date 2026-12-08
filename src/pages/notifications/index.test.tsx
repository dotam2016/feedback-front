import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { NotificationsPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`
const N1 = {
  id: 'n1',
  userId: 'u',
  feedbackId: 'f1',
  type: 'commented',
  title: 'Bình luận mới',
  body: 'Ai đó đã bình luận',
  isRead: false,
  createdAt: '2026-01-01T00:00:00.000Z',
}

describe('NotificationsPage', () => {
  it('lists notifications and marks one as read', async () => {
    server.use(
      http.get(url('/notifications'), () => HttpResponse.json([N1])),
      http.patch(url('/notifications/n1/read'), () =>
        HttpResponse.json({ ...N1, isRead: true }),
      ),
    )
    renderWithProviders(<NotificationsPage />)

    expect(await screen.findByText('Bình luận mới')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Đã đọc' }))
    expect(
      screen.queryByRole('button', { name: 'Đã đọc' }),
    ).not.toBeInTheDocument()
  })

  it('marks everything read and disables the button when nothing is unread', async () => {
    server.use(
      http.get(url('/notifications'), () => HttpResponse.json([N1])),
      http.post(url('/notifications/read-all'), () =>
        HttpResponse.json({ count: 1 }),
      ),
    )
    renderWithProviders(<NotificationsPage />)

    await screen.findByText('Bình luận mới')
    const button = screen.getByRole('button', {
      name: 'Đánh dấu tất cả đã đọc',
    })
    await userEvent.click(button)
    await screen.findByText('Bình luận mới')
    expect(button).toBeDisabled()
  })

  it('shows the empty state', async () => {
    server.use(http.get(url('/notifications'), () => HttpResponse.json([])))
    renderWithProviders(<NotificationsPage />)
    expect(
      await screen.findByText('Chưa có thông báo nào.'),
    ).toBeInTheDocument()
  })
})

describe('NotificationsPage pagination', () => {
  it('loads the next page with the last id as cursor, then hides the button on a short page', async () => {
    const page1 = Array.from({ length: 50 }, (_, i) => ({
      ...N1,
      id: `n${i}`,
      title: `T${i}`,
    }))
    const cursors: (string | null)[] = []
    server.use(
      http.get(url('/notifications'), ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor')
        cursors.push(cursor)
        return HttpResponse.json(
          cursor ? [{ ...N1, id: 'older', title: 'Older one' }] : page1,
        )
      }),
    )
    renderWithProviders(<NotificationsPage />)

    await userEvent.click(
      await screen.findByRole('button', { name: 'Tải thêm' }),
    )
    expect(await screen.findByText('Older one')).toBeInTheDocument()
    expect(cursors).toEqual([null, 'n49'])
    expect(
      screen.queryByRole('button', { name: 'Tải thêm' }),
    ).not.toBeInTheDocument()
  })
})

describe('NotificationsPage mention label', () => {
  it('labels a mentioned notification', async () => {
    server.use(
      http.get(url('/notifications'), () =>
        HttpResponse.json([{ ...N1, type: 'mentioned', title: 'Bạn được nhắc đến' }]),
      ),
    )
    renderWithProviders(<NotificationsPage />)
    expect(await screen.findByText('Được nhắc đến')).toBeInTheDocument()
  })
})
