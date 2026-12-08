import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { CommentRedirectPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`

function Where() {
  const location = useLocation()
  return <div>at {location.pathname + location.search}</div>
}

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/comments/:commentId" element={<CommentRedirectPage />} />
      <Route path="/feedbacks/:feedbackId" element={<Where />} />
    </Routes>,
    '/comments/c1',
  )
}

describe('CommentRedirectPage', () => {
  it('redirects to the feedback with ?commentId=', async () => {
    server.use(
      http.get(url('/comments/c1'), () =>
        HttpResponse.json({ id: 'c1', feedbackId: 'f9', commentNo: 3 }),
      ),
    )
    renderPage()
    expect(
      await screen.findByText('at /feedbacks/f9?commentId=c1'),
    ).toBeInTheDocument()
  })

  it('shows the permission message on 403', async () => {
    server.use(
      http.get(url('/comments/c1'), () =>
        HttpResponse.json({ message: 'x' }, { status: 403 }),
      ),
    )
    renderPage()
    expect(
      await screen.findByText('Bạn không có quyền xem feedback/comment này.'),
    ).toBeInTheDocument()
  })

  it('shows not-found on 404', async () => {
    server.use(
      http.get(url('/comments/c1'), () =>
        HttpResponse.json({ message: 'x' }, { status: 404 }),
      ),
    )
    renderPage()
    expect(
      await screen.findByText('Không tìm thấy bình luận.'),
    ).toBeInTheDocument()
  })
})
