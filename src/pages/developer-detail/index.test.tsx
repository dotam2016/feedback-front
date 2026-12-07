import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { DeveloperDetailPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route
        path="/developers/:developerId"
        element={<DeveloperDetailPage />}
      />
    </Routes>,
    '/developers/d1',
  )
}

describe('DeveloperDetailPage', () => {
  it('shows counts and the visible assigned feedback', async () => {
    server.use(
      http.get(url('/developers/d1'), () =>
        HttpResponse.json({
          id: 'd1',
          name: 'Dev A',
          avatarUrl: null,
          accountStatus: 'active',
          counts: { total: 1, open: 1, inProgress: 0, resolved: 0, closed: 0 },
          feedbacks: [
            {
              id: 'f1',
              title: 'Broken button',
              status: 'open',
              priority: null,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
              closedAt: null,
              issue: {
                id: 'i1',
                repoId: 'r1',
                issueTitle: 'Issue X',
                issueUrl: null,
                issueIid: null,
              },
            },
          ],
        }),
      ),
    )
    renderPage()

    expect(
      await screen.findByRole('heading', { name: 'Dev A' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Broken button')).toBeInTheDocument()
    expect(screen.getByText('Issue X')).toBeInTheDocument()
  })

  it('shows a permission message on 403', async () => {
    server.use(
      http.get(url('/developers/d1'), () =>
        HttpResponse.json(
          { message: 'no', error: 'Forbidden', statusCode: 403 },
          { status: 403 },
        ),
      ),
    )
    renderPage()
    expect(
      await screen.findByText('Bạn không có quyền xem developer này.'),
    ).toBeInTheDocument()
  })

  it('shows not-found on 404', async () => {
    server.use(
      http.get(url('/developers/d1'), () =>
        HttpResponse.json({ message: 'no' }, { status: 404 }),
      ),
    )
    renderPage()
    expect(
      await screen.findByText('Không tìm thấy developer.'),
    ).toBeInTheDocument()
  })
})
