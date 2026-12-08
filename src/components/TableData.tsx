import {
  type ColumnDef,
  type OnChangeFn,
  type RowSelectionState,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

interface TableDataProps<TData> {
  columns: ColumnDef<TData, unknown>[]
  data: TData[]
  isLoading?: boolean
  isError?: boolean
  loadingMessage?: string
  errorMessage?: string
  emptyMessage?: string
  loadingRowCount?: number
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  onRowClick?: (row: TData) => void
  getRowId?: (row: TData) => string
  className?: string
}

export function TableData<TData>({
  columns,
  data,
  isLoading = false,
  isError = false,
  loadingMessage = 'Loading...',
  errorMessage = 'Failed to load data.',
  emptyMessage = 'No data available.',
  loadingRowCount = 5,
  rowSelection,
  onRowSelectionChange,
  onRowClick,
  getRowId,
  className,
}: TableDataProps<TData>) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId,
    enableRowSelection: !!onRowSelectionChange,
    onRowSelectionChange,
    state: {
      ...(rowSelection !== undefined ? { rowSelection } : {}),
    },
  })

  return (
    <div className={cn('max-w-full overflow-x-auto rounded-lg border border-border', className)}>
      <Table>
        <TableHeader className="bg-muted/50">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id} className="text-center">
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading && (
            <>
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="sr-only">
                  {loadingMessage}
                </TableCell>
              </TableRow>
              {Array.from({ length: loadingRowCount }).map((_, rowIndex) => (
                <TableRow key={`skeleton-row-${rowIndex}`} className="hover:bg-transparent">
                  {columns.map((_, columnIndex) => (
                    <TableCell key={columnIndex} className="text-center">
                      <Skeleton className="mx-auto h-4 w-3/4" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </>
          )}
          {!isLoading && isError && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="h-32 text-center text-destructive">
                {errorMessage}
              </TableCell>
            </TableRow>
          )}
          {!isLoading &&
            !isError &&
            table.getRowModel().rows.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          {!isLoading &&
            !isError &&
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && 'selected'}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                className={onRowClick ? 'cursor-pointer' : undefined}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className="text-center">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  )
}
