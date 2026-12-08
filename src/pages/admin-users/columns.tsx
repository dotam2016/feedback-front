import { format } from 'date-fns'
import type { ColumnDef } from '@tanstack/react-table'
import type { VariantProps } from 'class-variance-authority'
import { Badge, type badgeVariants } from '@/components/ui/badge'
import { ACCOUNT_STATUS_LABEL, ROLE_LABEL } from '@/constants/constant'
import type { AccountStatus } from '@/types/auth'
import type { User } from '@/types/user'

type BadgeVariant = VariantProps<typeof badgeVariants>['variant']

export const ACCOUNT_STATUS_BADGE_VARIANT: Record<AccountStatus, BadgeVariant> =
  {
    active: 'default',
    temporarily_locked: 'destructive',
    disabled: 'outline',
  }

export function createUserColumns(): ColumnDef<User, unknown>[] {
  return [
    { accessorKey: 'username', header: 'Username' },
    { accessorKey: 'name', header: 'Tên' },
    { accessorKey: 'email', header: 'Email' },
    {
      accessorKey: 'role',
      header: 'Vai trò',
      cell: ({ row }) => ROLE_LABEL[row.original.role],
    },
    {
      accessorKey: 'accountStatus',
      header: 'Trạng thái',
      cell: ({ row }) => (
        <Badge
          variant={ACCOUNT_STATUS_BADGE_VARIANT[row.original.accountStatus]}
        >
          {ACCOUNT_STATUS_LABEL[row.original.accountStatus]}
        </Badge>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Ngày tạo',
      cell: ({ row }) =>
        format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm'),
    },
  ]
}
