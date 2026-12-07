import type { ColumnDef } from '@tanstack/react-table'
import type { DeveloperSummary } from '@/types/dashboard'

export function createDeveloperColumns(): ColumnDef<
  DeveloperSummary,
  unknown
>[] {
  return [
    { accessorKey: 'name', header: 'Tên' },
    {
      id: 'total',
      header: 'Tổng',
      cell: ({ row }) => row.original.counts.total,
    },
    { id: 'open', header: 'Mở', cell: ({ row }) => row.original.counts.open },
    {
      id: 'inProgress',
      header: 'Đang xử lý',
      cell: ({ row }) => row.original.counts.inProgress,
    },
    {
      id: 'resolved',
      header: 'Đã giải quyết',
      cell: ({ row }) => row.original.counts.resolved,
    },
    {
      id: 'closed',
      header: 'Đã đóng',
      cell: ({ row }) => row.original.counts.closed,
    },
  ]
}
