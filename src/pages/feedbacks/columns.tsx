import { format } from 'date-fns'
import type { ColumnDef } from '@tanstack/react-table'
import { Badge, type badgeVariants } from '@/components/ui/badge'
import { FEEDBACK_PRIORITY_LABEL, FEEDBACK_STATUS_LABEL } from '@/constants/constant'
import type { Feedback, FeedbackPriority, FeedbackStatus } from '@/types/feedback'
import type { Issue } from '@/types/issue'
import type { VariantProps } from 'class-variance-authority'

type BadgeVariant = VariantProps<typeof badgeVariants>['variant']

export const STATUS_BADGE_VARIANT: Record<FeedbackStatus, BadgeVariant> = {
  open: 'outline',
  in_progress: 'secondary',
  resolved: 'default',
  closed: 'outline',
}

export const PRIORITY_BADGE_VARIANT: Record<FeedbackPriority, BadgeVariant> = {
  low: 'secondary',
  medium: 'secondary',
  high: 'default',
  urgent: 'destructive',
}

export function createFeedbackColumns(issuesById: Map<string, Issue>): ColumnDef<Feedback, unknown>[] {
  return [
    {
      accessorKey: 'title',
      header: 'Tiêu đề',
      cell: ({ row }) => (
        <span className="block max-w-xs truncate" title={row.original.title}>
          {row.original.title}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => {
        const status = row.original.status
        return <Badge variant={STATUS_BADGE_VARIANT[status]}>{FEEDBACK_STATUS_LABEL[status]}</Badge>
      },
    },
    {
      accessorKey: 'priority',
      header: 'Độ ưu tiên',
      cell: ({ row }) => {
        const priority = row.original.priority
        return (
          <Badge variant={PRIORITY_BADGE_VARIANT[priority]}>{FEEDBACK_PRIORITY_LABEL[priority]}</Badge>
        )
      },
    },
    {
      id: 'issue',
      header: 'Issue',
      cell: ({ row }) => issuesById.get(row.original.issueId)?.issueTitle ?? '—',
    },
    {
      accessorKey: 'createdAt',
      header: 'Ngày tạo',
      cell: ({ row }) => format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm'),
    },
  ]
}
