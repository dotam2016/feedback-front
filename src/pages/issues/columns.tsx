import { format } from 'date-fns'
import type { ColumnDef } from '@tanstack/react-table'
import type { Issue } from '@/types/issue'
import type { Repository } from '@/types/repository'

export function createIssueColumns(
  repositoriesById: Map<string, Repository>,
): ColumnDef<Issue, unknown>[] {
  return [
    {
      accessorKey: 'issueTitle',
      header: 'Issue',
      cell: ({ row }) =>
        row.original.issueUrl ? (
          <a
            href={row.original.issueUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary underline"
          >
            {row.original.issueTitle}
          </a>
        ) : (
          row.original.issueTitle
        ),
    },
    {
      id: 'repository',
      header: 'Repository',
      cell: ({ row }) => repositoriesById.get(row.original.repoId)?.name ?? '—',
    },
    {
      accessorKey: 'createdAt',
      header: 'Ngày tạo',
      cell: ({ row }) =>
        format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm'),
    },
  ]
}
