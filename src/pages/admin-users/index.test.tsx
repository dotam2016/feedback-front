import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router-dom'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import type { User } from '@/types/user'
import { AdminUsersPage } from './index'
import { DeleteDeveloperDialog } from './delete-developer-dialog'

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

function setup(
  role: 'reviewer' | 'developer',
  deleteStatus = 200,
  delayMs = 0,
  // Returns the list for the n-th GET /users call (1-based).
  listFor: (call: number) => typeof USERS = () => USERS,
) {
  const calls: string[] = []
  const listCalls = { count: 0 }
  server.use(
    http.get(url('/auth/me'), () =>
      HttpResponse.json({ type: 'session', sub: 'r1', role, iat: 0, exp: 0 }),
    ),
    http.get(url('/users'), () => {
      listCalls.count += 1
      return HttpResponse.json(listFor(listCalls.count))
    }),
    http.delete(url('/users/:id'), async ({ params }) => {
      calls.push(String(params.id))
      if (delayMs) await delay(delayMs)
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
  renderWithProviders(
    <Routes>
      <Route path="/" element={<AdminUsersPage />} />
      <Route path="/admin/users/:userId" element={<p>detail page</p>} />
    </Routes>,
  )
  return { calls, listCalls }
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
    const { calls } = setup('reviewer')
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
    [400, /Không xóa được/],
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

  it('closes on Escape and resets the input', async () => {
    setup('reviewer')
    await userEvent.type(await openDialog(), 'DEL')
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(await openDialog()).toHaveValue('')
  })

  it('keeps confirm disabled for a leading space', async () => {
    setup('reviewer')
    await userEvent.type(await openDialog(), ' DELETE')
    expect(screen.getByRole('button', { name: 'Xóa tài khoản' })).toBeDisabled()
  })

  it('clears the input and the alert after closing following an error', async () => {
    setup('reviewer', 500)
    await userEvent.type(await openDialog(), 'DELETE')
    await userEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    await screen.findByRole('alert')
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(await openDialog()).toHaveValue('')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('blocks closing and double submit while the request is pending', async () => {
    const { calls } = setup('reviewer', 200, 300)
    await userEvent.type(await openDialog(), 'DELETE')
    await userEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    const pending = await screen.findByRole('button', { name: 'Đang xóa...' })
    expect(pending).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    // Enter on the still-enabled input must not submit a second time.
    const input = screen.getByRole('textbox')
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(calls).toEqual(['d1'])
  })

  it('does not navigate when Delete is clicked', async () => {
    setup('reviewer')
    await openDialog()
    expect(screen.queryByText('detail page')).not.toBeInTheDocument()
  })

  it('submits on Enter only when the text is exactly DELETE', async () => {
    const { calls } = setup('reviewer')
    const input = await openDialog()
    await userEvent.type(input, 'delete{Enter}')
    expect(calls).toEqual([])
    await userEvent.clear(input)
    await userEvent.type(input, 'DELETE{Enter}')
    await waitFor(() => expect(calls).toEqual(['d1']))
  })

  it('refetches the list after a 404 so the stale row can disappear', async () => {
    const { listCalls } = setup('reviewer', 404, 0, (call) =>
      call === 1 ? USERS : USERS.filter((u) => u.id !== 'd1'),
    )
    await userEvent.type(await openDialog(), 'DELETE')
    await userEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    await screen.findByRole('alert')
    await waitFor(() => expect(listCalls.count).toBeGreaterThan(1))
    // The stale row's Delete button is gone (the dialog itself stays open).
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Xóa dev1' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('clears the success notice when a new delete popup is opened', async () => {
    setup('reviewer')
    await userEvent.type(await openDialog(), 'DELETE')
    await userEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    await screen.findByText('Đã xóa tài khoản developer dev1.')
    await openDialog()
    expect(
      screen.queryByText('Đã xóa tài khoản developer dev1.'),
    ).not.toBeInTheDocument()
  })

  it('clears the success notice when the status filter changes', async () => {
    setup('reviewer')
    await userEvent.type(await openDialog(), 'DELETE')
    await userEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    await screen.findByText('Đã xóa tài khoản developer dev1.')
    await userEvent.click(
      screen.getByRole('combobox', { name: 'Trạng thái tài khoản' }),
    )
    await userEvent.click(
      await screen.findByRole('option', { name: /Hoạt động|active/i }),
    )
    expect(
      screen.queryByText('Đã xóa tài khoản developer dev1.'),
    ).not.toBeInTheDocument()
  })
})

describe('DeleteDeveloperDialog closing animation', () => {
  afterEach(() => vi.restoreAllMocks())

  it('keeps the closing name during the exit animation and shows the right name when reopened', async () => {
    // jsdom has no CSS animations, so Radix would unmount immediately. Fake a
    // changing animationName so Presence waits for `animationend` like a browser.
    let animationName = 'in'
    const real = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const styles = real(el, pseudo)
      return new Proxy(styles, {
        get: (target, prop) =>
          prop === 'animationName'
            ? animationName
            : Reflect.get(target, prop) instanceof Function
              ? (
                  Reflect.get(target, prop) as (...a: unknown[]) => unknown
                ).bind(target)
              : Reflect.get(target, prop),
      })
    })
    const second = { ...USERS[1], id: 'd2', username: 'dev2', name: 'Dev Two' }

    function Harness() {
      const [user, setUser] = useState<User | null>(null)
      return (
        <>
          <button onClick={() => setUser(USERS[1] as User)}>open1</button>
          <button onClick={() => setUser(second as User)}>open2</button>
          <button
            onClick={() => {
              animationName = 'out'
              setUser(null)
            }}
          >
            close
          </button>
          <DeleteDeveloperDialog
            user={user}
            onClose={() => {}}
            onDeleted={() => {}}
          />
        </>
      )
    }
    renderWithProviders(<Harness />)

    // Modal dialogs set pointer-events: none on the body, so click without userEvent.
    fireEvent.click(screen.getByText('open1'))
    expect(await screen.findByText('Dev One')).toBeInTheDocument()
    // Modal dialogs set pointer-events: none on the body, so click without userEvent.
    fireEvent.click(screen.getByText('close'))
    // Still mounted (animation pending) and still describing the same user.
    expect(screen.getByText('Dev One')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toHaveTextContent('(dev1)')

    animationName = 'in'
    // Modal dialogs set pointer-events: none on the body, so click without userEvent.
    fireEvent.click(screen.getByText('open2'))
    expect(await screen.findByText('Dev Two')).toBeInTheDocument()
    expect(screen.queryByText('Dev One')).not.toBeInTheDocument()
  })
})
