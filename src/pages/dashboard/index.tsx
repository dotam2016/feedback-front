import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useLoginProfile, useMeQuery } from '@/hooks/useAuth'
import { ROLE_LABEL } from '@/constants/constant'

export function DashboardPage() {
  const meQuery = useMeQuery()
  const loginProfile = useLoginProfile()

  const displayName = loginProfile.data?.name
  const roleLabel = meQuery.data ? (ROLE_LABEL[meQuery.data.role] ?? meQuery.data.role) : ''

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Xin chào{displayName ? `, ${displayName}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Vai trò hiện tại: {roleLabel}
        </CardContent>
      </Card>
    </div>
  )
}
