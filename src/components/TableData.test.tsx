import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColumnDef } from '@tanstack/react-table'
import { TableData } from './TableData'

interface Row {
  id: string
  name: string
}

const columns: ColumnDef<Row, unknown>[] = [{ accessorKey: 'name', header: 'Name' }]

const data: Row[] = [
  { id: '1', name: 'Alice' },
  { id: '2', name: 'Bob' },
]

describe('TableData', () => {
  it('calls onRowClick with the row data when a row is clicked', async () => {
    const handleRowClick = vi.fn()
    const user = userEvent.setup()
    render(<TableData columns={columns} data={data} onRowClick={handleRowClick} />)

    await user.click(screen.getByText('Bob'))

    expect(handleRowClick).toHaveBeenCalledWith(data[1])
  })

  it('does not attach a click handler or pointer cursor when onRowClick is not provided', () => {
    render(<TableData columns={columns} data={data} />)

    const row = screen.getByText('Alice').closest('tr')
    expect(row).not.toHaveClass('cursor-pointer')
  })

  it('renders skeleton placeholder rows instead of real data while loading', () => {
    const { container } = render(<TableData columns={columns} data={data} isLoading />)

    expect(screen.queryByText('Alice')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
  })

  it('announces the loading message for screen readers while showing skeletons', () => {
    render(<TableData columns={columns} data={data} isLoading loadingMessage="Đang tải..." />)

    expect(screen.getByText('Đang tải...')).toBeInTheDocument()
  })
})
