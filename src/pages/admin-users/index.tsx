import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { TableData } from '@/components/TableData'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ACCOUNT_STATUS_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useUsersQuery } from '@/hooks/useUsers'
import type { AccountStatus } from '@/types/auth'
import { createUserColumns } from './columns'

const STATUS_OPTIONS: AccountStatus[] = [
  'active',
  'temporarily_locked',
  'disabled',
]
const ALL_VALUE = 'all'

function isAccountStatus(value: string | null): value is AccountStatus {
  return !!value && (STATUS_OPTIONS as string[]).includes(value)
}

export function AdminUsersPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  const status = isAccountStatus(statusParam) ? statusParam : undefined

  const usersQuery = useUsersQuery({ status })
  const columns = useMemo(() => createUserColumns(), [])

  const updateStatus = (value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === ALL_VALUE) {
          next.delete('status')
        } else {
          next.set('status', value)
        }
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Quản lý tài khoản</h1>
        <Button onClick={() => navigate(PATHS.adminUserCreate)}>
          <Plus className="size-4" />
          Tạo tài khoản
        </Button>
      </div>

      <Select value={status ?? ALL_VALUE} onValueChange={updateStatus}>
        <SelectTrigger className="w-56" aria-label="Trạng thái tài khoản">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Tất cả trạng thái</SelectItem>
          {STATUS_OPTIONS.map((option) => (
            <SelectItem key={option} value={option}>
              {ACCOUNT_STATUS_LABEL[option]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <TableData
        columns={columns}
        data={usersQuery.data ?? []}
        getRowId={(user) => user.id}
        isLoading={usersQuery.isPending}
        isError={usersQuery.isError}
        loadingMessage="Đang tải danh sách tài khoản..."
        errorMessage={
          usersQuery.error?.message?.join(' ') ??
          'Không tải được danh sách tài khoản.'
        }
        emptyMessage="Không có tài khoản nào phù hợp."
        onRowClick={(user) => navigate(PATHS.adminUserDetail(user.id))}
      />
    </div>
  )
}
