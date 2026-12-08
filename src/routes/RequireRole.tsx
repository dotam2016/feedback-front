import { Navigate, Outlet } from 'react-router-dom'
import { useMeQuery } from '@/hooks/useAuth'
import { PATHS } from '@/routes/paths'
import type { UserRole } from '@/types/auth'

/** UX guard only — the backend enforces the real authorization on every route. */
export function RequireRole({ role }: { role: UserRole }) {
  const meQuery = useMeQuery()

  if (meQuery.data?.role !== role) {
    return <Navigate to={PATHS.dashboard} replace />
  }

  return <Outlet />
}
