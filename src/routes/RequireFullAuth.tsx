import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useMeQuery } from '@/hooks/useAuth'
import { PATHS } from '@/routes/paths'

export function RequireFullAuth() {
  const meQuery = useMeQuery()
  const hasPassedGate = useAuthStore((state) => state.hasPassedGate)

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (meQuery.isError) {
    return <Navigate to={hasPassedGate ? PATHS.login : PATHS.gate} replace />
  }

  return <Outlet />
}
