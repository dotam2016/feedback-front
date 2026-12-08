import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { AdminStorageCleanupPage } from './index'

const url = (path: string) => `${api.defaults.baseURL}${path}`
const ITEM = {
  id: 'a1',
  feedbackId: 'f1',
  filePath: 'feedback-attachments/f1/a.png',
  fileUrl: null,
  mimeType: 'image/png',
  sizeBytes: 2048,
  createdBy: 'u1',
  createdAt: '2026-01-01T00:00:00.000Z',
}

describe('AdminStorageCleanupPage', () => {
  it('refuses to preview with no filter (an empty filter would match every attachment)', async () => {
    renderWithProviders(<AdminStorageCleanupPage />)
    await userEvent.click(screen.getByRole('button', { name: 'Xem trước' }))
    expect(
      await screen.findByText('Chọn ít nhất một điều kiện lọc'),
    ).toBeInTheDocument()
  })

  it('previews, then needs a second click to confirm, then reports the result', async () => {
    let confirmBody: unknown
    server.use(
      http.get(url('/storage-cleanup/preview'), () =>
        HttpResponse.json([ITEM]),
      ),
      http.post(url('/storage-cleanup/confirm'), async ({ request }) => {
        confirmBody = await request.json()
        return HttpResponse.json({
          count: 1,
          deletedIds: ['a1'],
          failedIds: [],
        })
      }),
    )
    renderWithProviders(<AdminStorageCleanupPage />)
    await userEvent.type(screen.getByLabelText('Cũ hơn (ngày)'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Xem trước' }))

    expect(
      await screen.findByText('feedback-attachments/f1/a.png'),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Xoá các file này' }),
    )
    expect(confirmBody).toBeUndefined()

    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận xoá' }))
    expect(await screen.findByText('Đã xoá 1 file.')).toBeInTheDocument()
    expect(confirmBody).toEqual({ olderThanDays: '30' })
  })

  it('reports partially failed deletions', async () => {
    server.use(
      http.get(url('/storage-cleanup/preview'), () =>
        HttpResponse.json([ITEM]),
      ),
      http.post(url('/storage-cleanup/confirm'), () =>
        HttpResponse.json({ count: 1, deletedIds: [], failedIds: ['a1'] }),
      ),
    )
    renderWithProviders(<AdminStorageCleanupPage />)
    await userEvent.type(screen.getByLabelText('Cũ hơn (ngày)'), '1')
    await userEvent.click(screen.getByRole('button', { name: 'Xem trước' }))
    await userEvent.click(
      await screen.findByRole('button', { name: 'Xoá các file này' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận xoá' }))

    await waitFor(() =>
      expect(screen.getByText(/1 file xoá thất bại/)).toBeInTheDocument(),
    )
  })
})
