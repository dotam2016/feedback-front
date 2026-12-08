import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { DashboardPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`
const SUMMARY = {
  scope: 'all',
  total: 12,
  byStatus: { open: 3, in_progress: 4, resolved: 3, closed: 2 },
  byPriority: { low: 1, medium: 6, high: 4, urgent: 1 },
  newLast7Days: 2,
  staleOver7Days: 1,
  byDeveloper: [
    {
      id: 'd1',
      name: 'Dev A',
      avatarUrl: null,
      accountStatus: 'active',
      counts: { total: 5, open: 1, inProgress: 2, resolved: 1, closed: 1 },
    },
  ],
}

describe('DashboardPage', () => {
  it('renders the summary and the per-developer breakdown', async () => {
    server.use(http.get(url('/dashboard'), () => HttpResponse.json(SUMMARY)))
    renderWithProviders(<DashboardPage />)

    expect(await screen.findByText('Số liệu toàn team.')).toBeInTheDocument()
    expect(screen.getByText('Tổng feedback').nextSibling).toHaveTextContent(
      '12',
    )
    expect(
      screen.getByText('Chưa cập nhật > 7 ngày').nextSibling,
    ).toHaveTextContent('1')
    expect(screen.getByRole('link', { name: 'Dev A' })).toHaveAttribute(
      'href',
      '/developers/d1',
    )
  })

  it('hides the developer breakdown for the developer scope', async () => {
    server.use(
      http.get(url('/dashboard'), () =>
        HttpResponse.json({ ...SUMMARY, scope: 'visible', byDeveloper: [] }),
      ),
    )
    renderWithProviders(<DashboardPage />)

    expect(
      await screen.findByText('Số liệu theo feedback bạn được phép xem.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Theo developer')).not.toBeInTheDocument()
  })

  it('shows an error when the summary fails', async () => {
    server.use(
      http.get(url('/dashboard'), () =>
        HttpResponse.json({ message: 'x' }, { status: 500 }),
      ),
    )
    renderWithProviders(<DashboardPage />)
    expect(
      await screen.findByText('Không tải được số liệu dashboard.'),
    ).toBeInTheDocument()
  })
})
