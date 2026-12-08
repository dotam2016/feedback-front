import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { AdminUserDetailPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`
const USER = {
  id: 'u1',
  username: 'dev1',
  email: 'dev1@x.com',
  name: 'Dev One',
  role: 'developer',
  accountStatus: 'temporarily_locked',
  avatarUrl: null,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
}

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/admin/users/:userId" element={<AdminUserDetailPage />} />
    </Routes>,
    '/admin/users/u1',
  )
}

describe('AdminUserDetailPage', () => {
  it('shows the unlock button only for a locked account and calls unlock', async () => {
    let unlocked = false
    server.use(
      http.get(url('/users'), () => HttpResponse.json([USER])),
      http.post(url('/users/u1/unlock'), () => {
        unlocked = true
        return HttpResponse.json({ ...USER, accountStatus: 'active' })
      }),
    )
    renderPage()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Mở khoá tài khoản' }),
    )
    expect(await screen.findByText('Đã mở khoá tài khoản.')).toBeInTheDocument()
    expect(unlocked).toBe(true)
  })

  it('hides unlock for an active account and requires confirmation before reset', async () => {
    let resets = 0
    server.use(
      http.get(url('/users'), () =>
        HttpResponse.json([{ ...USER, accountStatus: 'active' }]),
      ),
      http.post(url('/users/u1/reset-password'), () => {
        resets += 1
        return HttpResponse.json(USER)
      }),
    )
    renderPage()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Đặt lại mật khẩu' }),
    )
    expect(
      screen.queryByRole('button', { name: 'Mở khoá tài khoản' }),
    ).not.toBeInTheDocument()
    expect(resets).toBe(0)

    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
    expect(
      await screen.findByText(/Đã đặt lại mật khẩu về mặc định/),
    ).toBeInTheDocument()
    expect(resets).toBe(1)
  })

  it('shows a not-found state for an unknown user id', async () => {
    server.use(http.get(url('/users'), () => HttpResponse.json([])))
    renderPage()
    expect(
      await screen.findByText('Không tìm thấy tài khoản.'),
    ).toBeInTheDocument()
  })
})
