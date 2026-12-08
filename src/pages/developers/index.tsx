import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { TableData } from '@/components/TableData'
import { PATHS } from '@/routes/paths'
import { useDevelopersQuery } from '@/hooks/useDashboard'
import { createDeveloperColumns } from './columns'

export function DevelopersPage() {
  const navigate = useNavigate()
  const developersQuery = useDevelopersQuery()
  const columns = useMemo(() => createDeveloperColumns(), [])

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Developers</h1>
      <TableData
        columns={columns}
        data={developersQuery.data ?? []}
        getRowId={(developer) => developer.id}
        isLoading={developersQuery.isPending}
        isError={developersQuery.isError}
        loadingMessage="Đang tải danh sách developer..."
        errorMessage="Không tải được danh sách developer."
        emptyMessage="Chưa có developer nào."
        onRowClick={(developer) =>
          navigate(PATHS.developerDetail(developer.id))
        }
      />
    </div>
  )
}
