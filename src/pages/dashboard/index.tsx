import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useLoginProfile, useMeQuery, useProfileQuery } from '@/hooks/useAuth'
import { useDashboardQuery } from '@/hooks/useDashboard'
import { FEEDBACK_PRIORITY_LABEL, FEEDBACK_STATUS_LABEL, ROLE_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'

function CountCard({
  title,
  counts,
  labels,
}: {
  title: string
  counts: Record<string, number>
  labels: Record<string, string>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          {Object.entries(labels).map(([key, label]) => (
            <div key={key} className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{counts[key] ?? 0}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const meQuery = useMeQuery()
  const loginProfile = useLoginProfile()
  const profileQuery = useProfileQuery()
  const dashboardQuery = useDashboardQuery()

  const displayName = profileQuery.data?.name ?? loginProfile.data?.name
  const roleLabel = meQuery.data ? (ROLE_LABEL[meQuery.data.role] ?? meQuery.data.role) : ''
  const summary = dashboardQuery.data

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

      {dashboardQuery.isError && (
        <p className="text-sm text-destructive">Không tải được số liệu dashboard.</p>
      )}

      {summary && (
        <>
          <p className="text-sm text-muted-foreground">
            {summary.scope === 'all'
              ? 'Số liệu toàn team.'
              : 'Số liệu theo feedback bạn được phép xem.'}
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <CountCard
              title="Tổng quan"
              counts={{
                total: summary.total,
                new7: summary.newLast7Days,
                stale7: summary.staleOver7Days,
              }}
              labels={{
                total: 'Tổng feedback',
                new7: 'Mới trong 7 ngày',
                stale7: 'Chưa cập nhật > 7 ngày',
              }}
            />
            <CountCard
              title="Theo trạng thái"
              counts={summary.byStatus}
              labels={FEEDBACK_STATUS_LABEL}
            />
            <CountCard
              title="Theo độ ưu tiên"
              counts={summary.byPriority}
              labels={FEEDBACK_PRIORITY_LABEL}
            />
          </div>

          {summary.byDeveloper.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">Theo developer</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y text-sm">
                  {summary.byDeveloper.map((developer) => (
                    <li key={developer.id} className="flex items-center justify-between gap-4 py-2">
                      <Link
                        to={PATHS.developerDetail(developer.id)}
                        className="text-primary underline"
                      >
                        {developer.name}
                      </Link>
                      <span className="text-muted-foreground">
                        Tổng {developer.counts.total} · Mở {developer.counts.open} · Đang xử lý{' '}
                        {developer.counts.inProgress} · Xong{' '}
                        {developer.counts.resolved + developer.counts.closed}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
