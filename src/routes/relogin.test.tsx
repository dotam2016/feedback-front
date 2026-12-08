import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { delay, http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { useLogoutMutation, useMeQuery } from '@/hooks/useAuth'
import { useAuthStore } from '@/stores/auth.store'
import { LoginPage } from '@/pages/login'
import { AuthGate } from './AuthGate'
import { RequireFullAuth } from './RequireFullAuth'

// Stateful fake backend: one "session cookie" holding the current user's role.
function fakeBackend() {
  const state: { session: string | null } = { session: null }
  const users: Record<string, string> = { minhthanh: 'developer', HV0035: 'reviewer' }
  server.use(
    http.get(`${api.defaults.baseURL}/auth/me`, async () => {
      // Real latency matters: with an instant mock the pending state is batched away and the bug hides.
      await delay(30)
      return state.session
        ? HttpResponse.json({ type: 'session', sub: state.session, role: users[state.session], iat: 0, exp: 9999999999 })
        : HttpResponse.json({ statusCode: 401, message: 'Not authenticated.' }, { status: 401 })
    }),
    http.post(`${api.defaults.baseURL}/auth/login`, async ({ request }) => {
      const { username } = (await request.json()) as { username: string }
      state.session = username
      return HttpResponse.json({ id: username, role: users[username], mustChangePassword: false }, { status: 201 })
    }),
    http.post(`${api.defaults.baseURL}/auth/logout`, () => {
      state.session = null
      return HttpResponse.json({ success: true }, { status: 201 })
    }),
  )
}

function Dashboard() {
  const me = useMeQuery()
  const logout = useLogoutMutation()
  const navigate = useNavigate()
  return (
    <div>
      <span>dashboard as {me.data?.sub}</span>
      <button onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/login') })}>logout</button>
    </div>
  )
}

async function login(user: string) {
  await userEvent.type(await screen.findByLabelText('Tài khoản'), user)
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'Passw0rd!x')
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

describe('logout -> login as a different user', () => {
  // Regression: the refetch after login put /auth/me back to `pending`, AuthGate unmounted LoginPage mid-submit
  // and navigate() never ran, leaving the user on /login with no error.
  it('enters the main area as the second user', async () => {
    fakeBackend()
    useAuthStore.setState({ hasPassedGate: true })
    // Same defaults as the real app client (src/lib/query-client.ts).
    const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route element={<AuthGate />}>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<RequireFullAuth />}>
                <Route path="/dashboard" element={<Dashboard />} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await login('minhthanh')
    expect(await screen.findByText('dashboard as minhthanh')).toBeInTheDocument()
    await userEvent.click(screen.getByText('logout'))
    await screen.findByLabelText('Tài khoản')
    await login('HV0035')
    expect(await screen.findByText('dashboard as HV0035')).toBeInTheDocument()
  })
})
