import { useMemo } from 'react'
import { format } from 'date-fns'
import type { ColumnDef } from '@tanstack/react-table'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { TableData } from '@/components/TableData'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  FEEDBACK_PRIORITY_LABEL,
  FEEDBACK_STATUS_LABEL,
} from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useDeveloperQuery } from '@/hooks/useDashboard'
import {
  PRIORITY_BADGE_VARIANT,
  STATUS_BADGE_VARIANT,
} from '@/pages/feedbacks/columns'
import type { DeveloperFeedback } from '@/types/dashboard'

const COLUMNS: ColumnDef<DeveloperFeedback, unknown>[] = [
  { accessorKey: 'title', header: 'Tiêu đề' },
  {
    accessorKey: 'status',
    header: 'Trạng thái',
    cell: ({ row }) => (
      <Badge variant={STATUS_BADGE_VARIANT[row.original.status]}>
        {FEEDBACK_STATUS_LABEL[row.original.status]}
      </Badge>
    ),
  },
  {
    accessorKey: 'priority',
    header: 'Độ ưu tiên',
    cell: ({ row }) =>
      row.original.priority ? (
        <Badge variant={PRIORITY_BADGE_VARIANT[row.original.priority]}>
          {FEEDBACK_PRIORITY_LABEL[row.original.priority]}
        </Badge>
      ) : (
        '—'
      ),
  },
  {
    id: 'issue',
    header: 'Issue',
    cell: ({ row }) => row.original.issue.issueTitle,
  },
  {
    accessorKey: 'createdAt',
    header: 'Ngày tạo',
    cell: ({ row }) =>
      format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm'),
  },
]

export function DeveloperDetailPage() {
  const navigate = useNavigate()
  const { developerId } = useParams<{ developerId: string }>()
  const developerQuery = useDeveloperQuery(developerId as string)
  const developer = developerQuery.data
  const columns = useMemo(() => COLUMNS, [])

  if (developerQuery.isError) {
    const message =
      developerQuery.error.statusCode === 403
        ? 'Bạn không có quyền xem developer này.'
        : 'Không tìm thấy developer.'
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-sm text-muted-foreground">{message}</p>
          <Button asChild variant="outline">
            <Link to={PATHS.developers}>Quay lại danh sách</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="outline" className="w-fit">
        <Link to={PATHS.developers}>Quay lại danh sách</Link>
      </Button>

      {developerQuery.isPending && (
        <p className="text-sm text-muted-foreground">Đang tải...</p>
      )}
      {developer && (
        <>
          <Card>
            <CardContent className="flex flex-col gap-4">
              <h1 className="text-2xl font-semibold">{developer.name}</h1>
              <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
                {(
                  [
                    ['Tổng', developer.counts.total],
                    ['Mở', developer.counts.open],
                    ['Đang xử lý', developer.counts.inProgress],
                    ['Đã giải quyết', developer.counts.resolved],
                    ['Đã đóng', developer.counts.closed],
                  ] as const
                ).map(([label, count]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd>{count}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <TableData
            columns={columns}
            data={developer.feedbacks}
            getRowId={(feedback) => feedback.id}
            emptyMessage="Developer này chưa có feedback nào bạn được xem."
            onRowClick={(feedback) =>
              navigate(PATHS.feedbackDetail(feedback.id))
            }
          />
        </>
      )}
    </div>
  )
}
