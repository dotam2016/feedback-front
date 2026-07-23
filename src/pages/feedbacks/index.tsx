import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { TableData } from '@/components/TableData'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { FEEDBACK_PRIORITY_LABEL, FEEDBACK_STATUS_LABEL, PAGE_SIZE_OPTIONS } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useFeedbacksQuery, useIssuesQuery } from '@/hooks/useFeedbacks'
import { useMeQuery } from '@/hooks/useAuth'
import type { FeedbackPriority, FeedbackStatus } from '@/types/feedback'
import type { Issue } from '@/types/issue'
import { createFeedbackColumns } from './columns'

const STATUS_OPTIONS: FeedbackStatus[] = ['open', 'in_progress', 'resolved', 'closed']
const PRIORITY_OPTIONS: FeedbackPriority[] = ['low', 'medium', 'high', 'urgent']
const ALL_VALUE = 'all'

function isFeedbackStatus(value: string | null): value is FeedbackStatus {
  return !!value && (STATUS_OPTIONS as string[]).includes(value)
}

function isFeedbackPriority(value: string | null): value is FeedbackPriority {
  return !!value && (PRIORITY_OPTIONS as string[]).includes(value)
}

export function FeedbacksPage() {
  const navigate = useNavigate()
  const meQuery = useMeQuery()
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_OPTIONS[0])

  const statusParam = searchParams.get('status')
  const priorityParam = searchParams.get('priority')
  const status = isFeedbackStatus(statusParam) ? statusParam : undefined
  const priority = isFeedbackPriority(priorityParam) ? priorityParam : undefined

  const [appliedFilters, setAppliedFilters] = useState({ status, priority })
  if (appliedFilters.status !== status || appliedFilters.priority !== priority) {
    setAppliedFilters({ status, priority })
    setPage(1)
  }

  const feedbacksQuery = useFeedbacksQuery({ status, priority })
  const issuesQuery = useIssuesQuery()

  const issuesById = useMemo(() => {
    const map = new Map<string, Issue>()
    for (const issue of issuesQuery.data ?? []) {
      map.set(issue.id, issue)
    }
    return map
  }, [issuesQuery.data])

  const columns = useMemo(() => createFeedbackColumns(issuesById), [issuesById])

  const allFeedbacks = feedbacksQuery.data ?? []
  const pageCount = Math.max(1, Math.ceil(allFeedbacks.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pagedFeedbacks = allFeedbacks.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const updateFilter = (key: 'status' | 'priority', value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === ALL_VALUE) {
          next.delete(key)
        } else {
          next.set(key, value)
        }
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Feedbacks</h1>
        {meQuery.data?.role === 'reviewer' && (
          <Button onClick={() => navigate(PATHS.feedbackCreate)}>
            <Plus className="size-4" />
            Tạo feedback
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={status ?? ALL_VALUE} onValueChange={(value) => updateFilter('status', value)}>
          <SelectTrigger className="w-44" aria-label="Trạng thái">
            <SelectValue placeholder="Trạng thái" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Tất cả trạng thái</SelectItem>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {FEEDBACK_STATUS_LABEL[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={priority ?? ALL_VALUE}
          onValueChange={(value) => updateFilter('priority', value)}
        >
          <SelectTrigger className="w-44" aria-label="Độ ưu tiên">
            <SelectValue placeholder="Độ ưu tiên" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Tất cả độ ưu tiên</SelectItem>
            {PRIORITY_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {FEEDBACK_PRIORITY_LABEL[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <TableData
        columns={columns}
        data={pagedFeedbacks}
        getRowId={(feedback) => feedback.id}
        isLoading={feedbacksQuery.isPending}
        isError={feedbacksQuery.isError}
        loadingMessage="Đang tải feedback..."
        errorMessage={
          Array.isArray(feedbacksQuery.error?.message)
            ? feedbacksQuery.error.message.join(' ')
            : 'Không tải được danh sách feedback.'
        }
        emptyMessage="Không có feedback nào phù hợp."
        onRowClick={(feedback) => navigate(PATHS.feedbackDetail(feedback.id))}
      />

      <div className="flex items-center justify-between">
        <Select
          value={String(pageSize)}
          onValueChange={(value) => {
            setPageSize(Number(value))
            setPage(1)
          }}
        >
          <SelectTrigger className="w-28" aria-label="Số dòng mỗi trang">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size} / trang
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            Trước
          </Button>
          <span className="text-sm text-muted-foreground">
            Trang {currentPage} / {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => setPage((current) => current + 1)}
          >
            Sau
          </Button>
        </div>
      </div>
    </div>
  )
}
