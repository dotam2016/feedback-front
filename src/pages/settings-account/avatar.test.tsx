import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { SettingsAccountPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`
const PROFILE = {
  id: 'me',
  username: 'HV1',
  email: 'a@b.c',
  name: 'Me',
  role: 'reviewer',
  accountStatus: 'active',
  avatarUrl: null as string | null,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
}

async function renderPage(profile = PROFILE) {
  server.use(http.get(url('/users/me'), () => HttpResponse.json(profile)))
  renderWithProviders(<SettingsAccountPage />)
  return screen.findByLabelText('Chọn ảnh đại diện')
}

describe('avatar upload', () => {
  it('rejects a wrong type and an oversize file client-side', async () => {
    const input = await renderPage()
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'a.gif', { type: 'image/gif' })] },
    })
    expect(
      await screen.findByText('Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP.'),
    ).toBeInTheDocument()

    const big = new File(['x'], 'big.png', { type: 'image/png' })
    Object.defineProperty(big, 'size', { value: 3 * 1024 * 1024 })
    fireEvent.change(input, { target: { files: [big] } })
    expect(await screen.findByText('Ảnh vượt quá 2MB.')).toBeInTheDocument()
  })

  it('previews, uploads and then offers delete', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
    let uploaded = false
    const input = await renderPage()
    server.use(
      http.post(url('/users/me/avatar'), () => {
        uploaded = true
        return HttpResponse.json({
          ...PROFILE,
          avatarUrl: 'https://cdn/avatars/me/x.png',
        })
      }),
    )
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] },
    })
    expect(await screen.findByAltText('Avatar')).toHaveAttribute(
      'src',
      'blob:preview',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }))
    expect(
      await screen.findByRole('button', { name: 'Xoá ảnh' }),
    ).toBeInTheDocument()
    expect(uploaded).toBe(true)
    expect(screen.getByAltText('Avatar')).toHaveAttribute(
      'src',
      'https://cdn/avatars/me/x.png',
    )
  })

  it('maps a 413 from the server to a friendly message', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
    const input = await renderPage()
    server.use(
      http.post(url('/users/me/avatar'), () =>
        HttpResponse.json({ message: 'big' }, { status: 413 }),
      ),
    )
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] },
    })
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tải lên' }),
    )
    expect(await screen.findByText('Ảnh vượt quá 2MB.')).toBeInTheDocument()
  })

  it('deletes the avatar', async () => {
    const input = await renderPage({
      ...PROFILE,
      avatarUrl: 'https://cdn/avatars/me/x.png',
    })
    expect(input).toBeInTheDocument()
    server.use(
      http.delete(url('/users/me/avatar'), () => HttpResponse.json(PROFILE)),
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Xoá ảnh' }),
    )
    expect(await screen.findByText('M')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Xoá ảnh' }),
    ).not.toBeInTheDocument()
  })
})
