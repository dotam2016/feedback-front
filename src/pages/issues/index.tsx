import { useMemo } from 'react'
import { TableData } from '@/components/TableData'
import { useIssuesQuery } from '@/hooks/useFeedbacks'
import { useRepositoriesQuery } from '@/hooks/useRepositories'
import { createIssueColumns } from './columns'

export function IssuesPage() {
  const issuesQuery = useIssuesQuery()
  const repositoriesQuery = useRepositoriesQuery()

  const columns = useMemo(
    () =>
      createIssueColumns(
        new Map((repositoriesQuery.data ?? []).map((repo) => [repo.id, repo])),
      ),
    [repositoriesQuery.data],
  )

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Issues</h1>
      <TableData
        columns={columns}
        data={issuesQuery.data ?? []}
        getRowId={(issue) => issue.id}
        isLoading={issuesQuery.isPending}
        isError={issuesQuery.isError}
        loadingMessage="Đang tải issue..."
        errorMessage="Không tải được danh sách issue."
        emptyMessage="Chưa có issue nào."
      />
    </div>
  )
}
