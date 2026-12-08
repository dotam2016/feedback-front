import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { useAuthStore } from '@/stores/auth.store'
import { RATE_LIMITED_MESSAGE } from '@/constants/constant'
import { GatePage } from './gate'
import { LoginPage } from './login'

const tooMany = () =>
  HttpResponse.json(
    { statusCode: 429, message: 'ThrottlerException: Too Many Requests' },
    { status: 429 },
  )

describe('429 handling on auth pages', () => {
  it('gate shows a friendly message without leaking server detail', async () => {
    useAuthStore.setState({ hasPassedGate: false })
    server.use(http.post(`${api.defaults.baseURL}/auth/gate`, tooMany))
    renderWithProviders(<GatePage />)

    await userEvent.type(screen.getByLabelText('Mật khẩu truy cập'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))

    expect(await screen.findByText(RATE_LIMITED_MESSAGE)).toBeInTheDocument()
    expect(screen.queryByText(/Throttler/)).not.toBeInTheDocument()
  })

  it('login shows a friendly message', async () => {
    useAuthStore.setState({ hasPassedGate: true })
    server.use(http.post(`${api.defaults.baseURL}/auth/login`, tooMany))
    renderWithProviders(<LoginPage />)

    await userEvent.type(screen.getByLabelText('Tài khoản'), 'HV1')
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'whatever1')
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(await screen.findByText(RATE_LIMITED_MESSAGE)).toBeInTheDocument()
  })
})
