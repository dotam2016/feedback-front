import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { AdminUsersPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`
const base = {
  email: 'x@x.com',
  accountStatus: 'active',
  avatarUrl: null,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
}
const USERS = [
  { ...base, id: 'r1', username: 'boss', name: 'Boss', role: 'reviewer' },
  { ...base, id: 'd1', username: 'dev1', name: 'Dev One', role: 'developer' },
]

function setup(role: 'reviewer' | 'developer', deleteStatus = 200) {
  const calls: string[] = []
  server.use(
    http.get(url('/auth/me'), () =>
      HttpResponse.json({ type: 'session', sub: 'r1', role, iat: 0, exp: 0 }),
    ),
    http.get(url('/users'), () => HttpResponse.json(USERS)),
    http.delete(url('/users/:id'), ({ params }) => {
      calls.push(String(params.id))
      return deleteStatus === 200
        ? HttpResponse.json({ success: true })
        : deleteStatus === 0
          ? HttpResponse.error()
          : HttpResponse.json(
              { statusCode: deleteStatus, error: 'E', message: ['x'] },
              { status: deleteStatus },
            )
    }),
  )
  renderWithProviders(<AdminUsersPage />)
  return calls
}

async function openDialog() {
  await userEvent.click(await screen.findByRole('button', { name: 'Xóa dev1' }))
  return screen.getByRole('textbox')
}

describe('AdminUsersPage delete developer', () => {
  it('shows Delete only to a reviewer, only on developers (not self/reviewers)', async () => {
    setup('reviewer')
    expect(
      await screen.findByRole('button', { name: 'Xóa dev1' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Xóa boss' }),
    ).not.toBeInTheDocument()
  })

  it('hides Delete from a developer', async () => {
    setup('developer')
    await screen.findByText('dev1')
    expect(
      screen.queryByRole('button', { name: /^Xóa/ }),
    ).not.toBeInTheDocument()
  })

  it('keeps confirm disabled until exactly DELETE is typed, then calls the API', async () => {
    const calls = setup('reviewer')
    const input = await openDialog()
    const confirm = screen.getByRole('button', { name: 'Xóa tài khoản' })
    expect(confirm).toBeDisabled()
    for (const wrong of ['delete', 'DELETE ', 'DELET']) {
      await userEvent.clear(input)
      await userEvent.type(input, wrong)
      expect(confirm).toBeDisabled()
    }
    await userEvent.clear(input)
    await userEvent.type(input, 'DELETE')
    expect(confirm).toBeEnabled()
    await userEvent.click(confirm)
    expect(
      await screen.findByText('Đã xóa tài khoản developer dev1.'),
    ).toBeInTheDocument()
    expect(calls).toEqual(['d1'])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('resets the input when the dialog is cancelled and reopened', async () => {
    setup('reviewer')
    const input = await openDialog()
    await userEvent.type(input, 'DEL')
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(await openDialog()).toHaveValue('')
  })

  it.each([
    [401, /hết hạn/],
    [403, /không có quyền/],
    [404, /không tồn tại/],
    [500, /Không xóa được/],
    [0, /Lỗi mạng/],
  ])('shows an error and keeps the popup open on %s', async (status, text) => {
    setup('reviewer', status)
    const input = await openDialog()
    await userEvent.type(input, 'DELETE')
    await userEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
