import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { renderWithProviders } from '@/test/render'
import { useMeQuery } from '@/hooks/useAuth'
import { RequireRole } from './RequireRole'

function Harness() {
  // RequireRole relies on the parent RequireFullAuth having loaded /auth/me; mimic that here.
  const meQuery = useMeQuery()
  if (meQuery.isPending) return null
  return (
    <Routes>
      <Route path="/dashboard" element={<div>dashboard</div>} />
      <Route element={<RequireRole role="reviewer" />}>
        <Route path="/admin/users" element={<div>admin users</div>} />
      </Route>
    </Routes>
  )
}

const me = (role: string) =>
  http.get(`${api.defaults.baseURL}/auth/me`, () =>
    HttpResponse.json({
      type: 'session',
      sub: 'x',
      role,
      iat: 0,
      exp: 9999999999,
    }),
  )

describe('RequireRole', () => {
  it('lets a reviewer through', async () => {
    server.use(me('reviewer'))
    renderWithProviders(<Harness />, '/admin/users')
    expect(await screen.findByText('admin users')).toBeInTheDocument()
  })

  it('redirects a developer to the dashboard', async () => {
    server.use(me('developer'))
    renderWithProviders(<Harness />, '/admin/users')
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
    expect(screen.queryByText('admin users')).not.toBeInTheDocument()
  })
})
