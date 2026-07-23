import { Outlet } from 'react-router-dom'
import { useMeQuery } from '@/hooks/useAuth'

export function AuthGate() {
  const meQuery = useMeQuery()

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  return <Outlet />
}
