# Feedback List Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `/feedbacks` list page (reviewer sees all feedback, developer sees only assigned feedback per backend role logic) with status/priority filters synced to the URL, a placeholder `/feedbacks/:id` detail route, and a sidebar nav entry — backed by real tests using the Vitest/RTL/MSW/Playwright stack this project now has.

**Architecture:** `src/types/feedback.ts` + `src/types/issue.ts` define the API shapes (verified against the real backend). `src/services/feedback.service.ts` / `issue.service.ts` are thin axios wrappers. `src/hooks/useFeedbacks.ts` wraps them in React Query. `src/pages/feedbacks/columns.tsx` defines `@tanstack/react-table` column defs (co-located with the page, per project convention — never in `src/components/`). `src/pages/feedbacks/index.tsx` owns URL-synced filters (`useSearchParams`) and client-side pagination, and renders through the existing (currently unused) `src/components/TableData.tsx`, extended with an `onRowClick` prop. `src/pages/feedback-detail/index.tsx` is a placeholder page so rows can link out today.

**Tech Stack:** React 19, TypeScript, react-router-dom v7, @tanstack/react-query, @tanstack/react-table, axios, date-fns, shadcn/ui (Table, Select, Badge, Button, Card), Vitest + React Testing Library + MSW for tests, Playwright for one E2E check.

## Global Constraints

- Follow the approved spec verbatim for scope, data shapes, and UI decisions: `docs/superpowers/specs/2026-07-23-feedback-list-page-design.md`. Out of scope per that spec: full-text search (backend doesn't support it yet), a real feedback detail page, a "create feedback" button, a Repository column.
- **Table column defs always live in `src/pages/<page>/columns.tsx`**, co-located with that page — never under `src/components/`. This is a standing project convention (confirmed by the user), not specific to this one page.
- Status/priority filters are the **only** state synced to the URL (`?status=`, `?priority=`) — pagination `page`/`pageSize` stay as local component state, not in the URL. The "All" option for a filter means the query param is **absent** from the URL entirely (never `status=all`).
- Reuse `src/components/TableData.tsx` (already in the codebase, currently unused) for the table instead of writing a new table renderer — extend it with `onRowClick` rather than duplicating loading/error/empty-state logic elsewhere.
- Backend query params: `GET /feedbacks` accepts `status` and `priority` (both optional). `GET /issues` accepts no query params and always returns the full list — feedback→issue is joined client-side via `issueId`, there is no backend join.
- Package manager is pnpm. Tests: co-located `*.test.ts(x)` files, `pnpm test` (Vitest) / `pnpm test:e2e` (Playwright) as already wired up. New tests should use `@/test/msw/server` (the shared MSW test server from the FE test-tooling work) to mock `/feedbacks` and `/issues` — do not hand-roll a different mocking approach.
- Repo has git now. Work in an isolated worktree/branch; each task ends with its own commit (stage only what that task touched, never a blanket `git add -A`).
- Real accounts available on the local backend for manual/E2E checks: `HV0035` / `Hivelab123@` (reviewer, `mustChangePassword: true` — do not change this password, it must stay untouched) with one real feedback in the DB; `plan-verify-dev` / `NewTestPass123` (developer, `mustChangePassword: false`, zero feedback assigned).

---

### Task 1: Feedback & Issue types, services, and React Query hooks

**Files:**
- Create: `src/types/feedback.ts`
- Create: `src/types/issue.ts`
- Create: `src/services/feedback.service.ts`
- Create: `src/services/issue.service.ts`
- Create: `src/services/feedback.service.test.ts`
- Create: `src/hooks/useFeedbacks.ts`

**Interfaces:**
- Consumes: `api` (axios instance) and `ApiErrorBody` from `src/lib/axios.ts`; `@/test/msw/server`'s `server` export (`SetupServerApi`) for the test.
- Produces: `Feedback`, `FeedbackStatus`, `FeedbackPriority`, `FeedbackListParams` (`src/types/feedback.ts`); `Issue` (`src/types/issue.ts`); `feedbackService.list(params: FeedbackListParams): Promise<Feedback[]>`; `issueService.list(): Promise<Issue[]>`; `useFeedbacksQuery(params: FeedbackListParams)` and `useIssuesQuery()` (React Query hooks) — all consumed by later tasks.

- [ ] **Step 1: Create the Feedback types**

Create `src/types/feedback.ts`:

```ts
export type FeedbackStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type FeedbackPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface Feedback {
  id: string
  issueId: string
  reviewerId: string
  title: string
  description: string
  status: FeedbackStatus
  priority: FeedbackPriority
  createdAt: string
  updatedAt: string
  closedAt: string | null
}

export interface FeedbackListParams {
  status?: FeedbackStatus
  priority?: FeedbackPriority
}
```

- [ ] **Step 2: Create the Issue type**

Create `src/types/issue.ts`:

```ts
export interface Issue {
  id: string
  repoId: string
  issueUrl: string
  issueTitle: string
  issueIid: string
  issueCreatedAt: string | null
  issueStatus: string
  createdAt: string
  updatedAt: string
}
```

- [ ] **Step 3: Create the feedback service**

Create `src/services/feedback.service.ts`:

```ts
import { api } from '@/lib/axios'
import type { Feedback, FeedbackListParams } from '@/types/feedback'

export const feedbackService = {
  async list(params: FeedbackListParams): Promise<Feedback[]> {
    const { data } = await api.get<Feedback[]>('/feedbacks', { params })
    return data
  },
}
```

- [ ] **Step 4: Create the issue service**

Create `src/services/issue.service.ts`:

```ts
import { api } from '@/lib/axios'
import type { Issue } from '@/types/issue'

export const issueService = {
  async list(): Promise<Issue[]> {
    const { data } = await api.get<Issue[]>('/issues')
    return data
  },
}
```

- [ ] **Step 5: Write the failing test for query-param behavior**

Create `src/services/feedback.service.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { feedbackService } from './feedback.service'
import { issueService } from './issue.service'

describe('feedbackService.list', () => {
  it('sends only the provided filter as a query param', async () => {
    let capturedUrl: URL | undefined
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks`, ({ request }) => {
        capturedUrl = new URL(request.url)
        return HttpResponse.json([])
      }),
    )

    await feedbackService.list({ status: 'open' })

    expect(capturedUrl?.searchParams.get('status')).toBe('open')
    expect(capturedUrl?.searchParams.has('priority')).toBe(false)
  })

  it('omits both filters entirely when neither is provided', async () => {
    let capturedUrl: URL | undefined
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks`, ({ request }) => {
        capturedUrl = new URL(request.url)
        return HttpResponse.json([])
      }),
    )

    await feedbackService.list({})

    expect(capturedUrl?.search).toBe('')
  })
})

describe('issueService.list', () => {
  it('fetches the full issue list with no query params', async () => {
    server.use(http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json([{ id: '1' }])))

    const issues = await issueService.list()

    expect(issues).toEqual([{ id: '1' }])
  })
})
```

- [ ] **Step 6: Run the test and verify it passes**

Run: `pnpm test src/services/feedback.service.test.ts`
Expected: `Test Files 1 passed (1)`, `Tests 3 passed (3)`, exit code 0. (This proves axios's default query-serializer already drops `undefined` params — if it didn't, the second test would fail with a non-empty `capturedUrl.search`.)

- [ ] **Step 7: Create the React Query hooks**

Create `src/hooks/useFeedbacks.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { feedbackService } from '@/services/feedback.service'
import { issueService } from '@/services/issue.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { Feedback, FeedbackListParams } from '@/types/feedback'
import type { Issue } from '@/types/issue'

export function useFeedbacksQuery(params: FeedbackListParams) {
  return useQuery<Feedback[], ApiErrorBody>({
    queryKey: ['feedbacks', params],
    queryFn: () => feedbackService.list(params),
  })
}

export function useIssuesQuery() {
  return useQuery<Issue[], ApiErrorBody>({
    queryKey: ['issues'],
    queryFn: issueService.list,
  })
}
```

- [ ] **Step 8: Type-check**

Run: `pnpm build`
Expected: exits 0.

- [ ] **Step 9: Commit**

```bash
git add src/types/feedback.ts src/types/issue.ts src/services/feedback.service.ts src/services/issue.service.ts src/services/feedback.service.test.ts src/hooks/useFeedbacks.ts
git commit -m "feat: add Feedback/Issue types, services, and React Query hooks"
```

---

### Task 2: Add row-click support to `TableData`

**Files:**
- Modify: `src/components/TableData.tsx`
- Create: `src/components/TableData.test.tsx`

**Interfaces:**
- Produces: new optional prop `onRowClick?: (row: TData) => void` on `TableData` — when provided, each data row becomes clickable (calls `onRowClick(row.original)`, gets `cursor-pointer`); when omitted, behavior is unchanged from today. Task 5 (`FeedbacksPage`) consumes this to navigate to the detail page.

- [ ] **Step 1: Write the failing tests**

Create `src/components/TableData.test.tsx`:

```tsx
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
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm test src/components/TableData.test.tsx`
Expected: FAIL — `onRowClick` doesn't exist on `TableDataProps` yet (TypeScript error) and/or the click does nothing.

- [ ] **Step 3: Add `onRowClick` to `TableData`**

In `src/components/TableData.tsx`, add `onRowClick` to the props interface:

```ts
interface TableDataProps<TData> {
  columns: ColumnDef<TData, unknown>[]
  data: TData[]
  isLoading?: boolean
  isError?: boolean
  loadingMessage?: string
  errorMessage?: string
  emptyMessage?: string
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  onRowClick?: (row: TData) => void
  getRowId?: (row: TData) => string
  className?: string
}
```

Destructure it in the component signature (add `onRowClick,` next to the other props), and update the data-row rendering block to:

```tsx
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
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm test src/components/TableData.test.tsx`
Expected: `Test Files 1 passed (1)`, `Tests 2 passed (2)`, exit code 0.

- [ ] **Step 5: Commit**

```bash
git add src/components/TableData.tsx src/components/TableData.test.tsx
git commit -m "feat: add onRowClick support to TableData"
```

---

### Task 3: Feedback status/priority labels and table column definitions

**Files:**
- Modify: `src/constants/constant.tsx`
- Create: `src/pages/feedbacks/columns.tsx`

**Interfaces:**
- Consumes: `Feedback`, `FeedbackStatus`, `FeedbackPriority` from `src/types/feedback.ts` (Task 1); `Issue` from `src/types/issue.ts` (Task 1); `Badge` from `src/components/ui/badge.tsx`.
- Produces: `FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string>`, `FEEDBACK_PRIORITY_LABEL: Record<FeedbackPriority, string>` (constants); `createFeedbackColumns(issuesById: Map<string, Issue>): ColumnDef<Feedback, unknown>[]` — consumed by `FeedbacksPage` (Task 5). No isolated test for this task; column rendering is exercised end-to-end by Task 5's integration tests (unit-testing `ColumnDef` cell renderers in isolation requires mocking TanStack Table's cell context, which is more awkward than valuable here).

- [ ] **Step 1: Add the status/priority labels to constants**

In `src/constants/constant.tsx`, add the import and two new exports (keep `ROLE_LABEL` and everything else as-is):

```ts
import type { UserRole } from '@/types/auth'
import type { FeedbackPriority, FeedbackStatus } from '@/types/feedback'

export const PAGE_SIZE_OPTIONS = [10, 20, 50]
export const APP_NAME = 'Issue Feedback Tracker'

export const ROLE_LABEL: Record<UserRole, string> = {
  reviewer: 'Reviewer',
  developer: 'Developer',
}

export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  open: 'Mở',
  in_progress: 'Đang xử lý',
  resolved: 'Đã giải quyết',
  closed: 'Đã đóng',
}

export const FEEDBACK_PRIORITY_LABEL: Record<FeedbackPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  urgent: 'Khẩn cấp',
}
```

- [ ] **Step 2: Create the column definitions**

Create `src/pages/feedbacks/columns.tsx`:

```tsx
import { format } from 'date-fns'
import type { ColumnDef } from '@tanstack/react-table'
import { Badge, type badgeVariants } from '@/components/ui/badge'
import { FEEDBACK_PRIORITY_LABEL, FEEDBACK_STATUS_LABEL } from '@/constants/constant'
import type { Feedback, FeedbackPriority, FeedbackStatus } from '@/types/feedback'
import type { Issue } from '@/types/issue'
import type { VariantProps } from 'class-variance-authority'

type BadgeVariant = VariantProps<typeof badgeVariants>['variant']

const STATUS_BADGE_VARIANT: Record<FeedbackStatus, BadgeVariant> = {
  open: 'outline',
  in_progress: 'secondary',
  resolved: 'default',
  closed: 'outline',
}

const PRIORITY_BADGE_VARIANT: Record<FeedbackPriority, BadgeVariant> = {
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
```

- [ ] **Step 3: Type-check**

Run: `pnpm build`
Expected: exits 0.

- [ ] **Step 4: Commit**

```bash
git add src/constants/constant.tsx src/pages/feedbacks/columns.tsx
git commit -m "feat: add feedback status/priority labels and table columns"
```

---

### Task 4: Routing — paths, feedback-detail placeholder, nav item

**Files:**
- Modify: `src/routes/paths.ts`
- Create: `src/pages/feedback-detail/index.tsx`
- Create: `src/pages/feedback-detail/index.test.tsx`
- Modify: `src/routes/index.tsx`
- Modify: `src/layouts/AppLayout.tsx`

**Interfaces:**
- Produces: `PATHS.feedbacks: string`, `PATHS.feedbackDetail: (id: string) => string`. `FeedbackDetailPage` component registered at route `feedbacks/:feedbackId`. `FeedbacksPage` (Task 5) is registered at route `feedbacks` here too, even though it doesn't exist until Task 5 — add the import and route now so Task 5 only has to create the file (see note in Step 3).
- Consumes: nothing new beyond existing routing/layout patterns already in the codebase.

- [ ] **Step 1: Add the feedback paths**

In `src/routes/paths.ts`, replace the full file with:

```ts
export const PATHS = {
  gate: '/gate',
  login: '/login',
  forcePasswordChange: '/force-password-change',
  dashboard: '/dashboard',
  feedbacks: '/feedbacks',
  feedbackDetail: (id: string) => `/feedbacks/${id}`,
} as const
```

- [ ] **Step 2: Write the failing test for the placeholder page**

Create `src/pages/feedback-detail/index.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { FeedbackDetailPage } from './index'

describe('FeedbackDetailPage', () => {
  it('shows the feedback id and a link back to the list', () => {
    render(
      <MemoryRouter initialEntries={['/feedbacks/abc-123']}>
        <Routes>
          <Route path="/feedbacks/:feedbackId" element={<FeedbackDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('abc-123')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Quay lại danh sách' })).toHaveAttribute(
      'href',
      '/feedbacks',
    )
  })
})
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm test src/pages/feedback-detail/index.test.tsx`
Expected: FAIL — `./index` (`src/pages/feedback-detail/index.tsx`) doesn't exist yet.

- [ ] **Step 4: Create the placeholder page**

Create `src/pages/feedback-detail/index.tsx`:

```tsx
import { Link, useParams } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PATHS } from '@/routes/paths'

export function FeedbackDetailPage() {
  const { feedbackId } = useParams<{ feedbackId: string }>()

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <h1 className="text-lg font-semibold">Feedback detail — sắp ra mắt</h1>
          <p className="text-sm text-muted-foreground">
            Trang chi tiết cho feedback <span className="font-mono">{feedbackId}</span> đang được
            xây dựng.
          </p>
          <Button asChild variant="outline">
            <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm test src/pages/feedback-detail/index.test.tsx`
Expected: `Test Files 1 passed (1)`, `Tests 1 passed (1)`, exit code 0.

- [ ] **Step 6: Register both feedback routes**

In `src/routes/index.tsx`, add imports for `FeedbacksPage` and `FeedbackDetailPage`, and register both routes alongside `dashboard`. The **full new file contents**:

```tsx
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'
import { GatePage } from '@/pages/gate'
import { ForcePasswordChangePage } from '@/pages/force-password-change'
import { FeedbacksPage } from '@/pages/feedbacks'
import { FeedbackDetailPage } from '@/pages/feedback-detail'
import { AuthGate } from '@/routes/AuthGate'
import { RequireFullAuth } from '@/routes/RequireFullAuth'
import { PATHS } from '@/routes/paths'

export const router = createBrowserRouter([
  {
    element: <AuthGate />,
    children: [
      { path: PATHS.gate, element: <GatePage /> },
      { path: PATHS.login, element: <LoginPage /> },
      { path: PATHS.forcePasswordChange, element: <ForcePasswordChangePage /> },
      {
        element: <RequireFullAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              // Child paths are relative to the parent route, unlike PATHS (used for absolute navigation).
              { index: true, element: <Navigate to={PATHS.dashboard} replace /> },
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'feedbacks', element: <FeedbacksPage /> },
              { path: 'feedbacks/:feedbackId', element: <FeedbackDetailPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to={PATHS.dashboard} replace /> },
    ],
  },
])
```

**Note:** this imports `FeedbacksPage` from `@/pages/feedbacks`, which does not exist until Task 5. `pnpm build` will fail after this step until Task 5 creates `src/pages/feedbacks/index.tsx` — that's expected and fine, this is a multi-task feature branch, not a shippable-at-every-commit constraint. Do not create a stub `FeedbacksPage` here to work around it.

- [ ] **Step 7: Add the sidebar nav item**

In `src/layouts/AppLayout.tsx`:

Change the icon import line:
```ts
import { ChevronRight, Home, LogOut, MessageSquare, Moon, PanelLeft, Sun } from 'lucide-react'
```

Change the `navItems` array:
```ts
const navItems = [
  { to: PATHS.dashboard, label: 'Dashboard', icon: Home, end: true },
  { to: PATHS.feedbacks, label: 'Feedbacks', icon: MessageSquare, end: false },
]
```

- [ ] **Step 8: Commit**

```bash
git add src/routes/paths.ts src/pages/feedback-detail/index.tsx src/pages/feedback-detail/index.test.tsx src/routes/index.tsx src/layouts/AppLayout.tsx
git commit -m "feat: add feedback routes, detail placeholder, and nav item"
```

---

### Task 5: `FeedbacksPage` — filters, data, table, pagination, row navigation

**Files:**
- Create: `src/pages/feedbacks/index.tsx`
- Create: `src/pages/feedbacks/index.test.tsx`
- Modify (only if needed — see the jsdom gotcha note in Step 3): `src/test/setup.ts`

**Interfaces:**
- Consumes: `useFeedbacksQuery`, `useIssuesQuery` (Task 1); `TableData` with `onRowClick` (Task 2); `FEEDBACK_STATUS_LABEL`, `FEEDBACK_PRIORITY_LABEL`, `PAGE_SIZE_OPTIONS` (`src/constants/constant.tsx`); `createFeedbackColumns` (Task 3); `PATHS.feedbackDetail` (Task 4); `Select`/`SelectTrigger`/`SelectValue`/`SelectContent`/`SelectItem` from `src/components/ui/select.tsx`; `Button` from `src/components/ui/button.tsx`.
- Produces: `FeedbacksPage` component, imported by `src/routes/index.tsx` (already wired in Task 4).

This task is TDD in the sense that matters here: the test file in Step 2 won't compile/pass until `index.tsx` exists (Step 3), so write the test first, watch it fail for the right reason, then implement.

- [ ] **Step 1: Note the exact strings the tests below depend on**

The test in Step 2 asserts against specific rendered text this component must produce: the empty-state message `Không có feedback nào phù hợp.`, the status label `Mở` / `Đã đóng` (from `FEEDBACK_STATUS_LABEL`), the priority label `Cao` (from `FEEDBACK_PRIORITY_LABEL`), and an `aria-label` of `Trạng thái` on the status filter's `SelectTrigger` (needed so the test can find it by accessible role/name — Radix `Select.Trigger` renders `role="combobox"`, but only gets an accessible name from an explicit `aria-label` here, not from the placeholder text alone). Keep these exact strings when writing Step 3.

- [ ] **Step 2: Write the failing integration tests**

Create `src/pages/feedbacks/index.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { FeedbacksPage } from './index'

const FEEDBACKS = [
  {
    id: 'f1',
    issueId: 'i1',
    reviewerId: 'r1',
    title: 'Unhandled null check',
    description: 'desc',
    status: 'open',
    priority: 'high',
    createdAt: '2026-07-22T08:39:17.801Z',
    updatedAt: '2026-07-22T08:39:17.801Z',
    closedAt: null,
  },
  {
    id: 'f2',
    issueId: 'i2',
    reviewerId: 'r1',
    title: 'Fix crash on logout',
    description: 'desc',
    status: 'closed',
    priority: 'low',
    createdAt: '2026-07-21T08:39:17.801Z',
    updatedAt: '2026-07-21T08:39:17.801Z',
    closedAt: '2026-07-22T08:39:17.801Z',
  },
]

const ISSUES = [
  {
    id: 'i1',
    repoId: 'repo1',
    issueUrl: 'https://gitlab.example/1',
    issueTitle: 'Fix login redirect loop',
    issueIid: '42',
    issueCreatedAt: null,
    issueStatus: 'opened',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'i2',
    repoId: 'repo1',
    issueUrl: 'https://gitlab.example/2',
    issueTitle: 'Logout button crashes',
    issueIid: '43',
    issueCreatedAt: null,
    issueStatus: 'opened',
    createdAt: '',
    updatedAt: '',
  },
]

function mockEndpoints() {
  server.use(
    http.get(`${api.defaults.baseURL}/feedbacks`, ({ request }) => {
      const url = new URL(request.url)
      const status = url.searchParams.get('status')
      const filtered = status ? FEEDBACKS.filter((f) => f.status === status) : FEEDBACKS
      return HttpResponse.json(filtered)
    }),
    http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json(ISSUES)),
  )
}

function renderPage(initialEntry = '/feedbacks') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/feedbacks" element={<FeedbacksPage />} />
          <Route path="/feedbacks/:feedbackId" element={<div>Detail page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('FeedbacksPage', () => {
  it('renders feedback rows with resolved issue titles and labeled status/priority', async () => {
    mockEndpoints()
    renderPage()

    expect(await screen.findByText('Unhandled null check')).toBeInTheDocument()
    expect(screen.getByText('Fix login redirect loop')).toBeInTheDocument()
    expect(screen.getByText('Mở')).toBeInTheDocument()
    expect(screen.getByText('Cao')).toBeInTheDocument()
  })

  it('reads the status filter from the URL on load and requests only matching feedbacks', async () => {
    mockEndpoints()
    renderPage('/feedbacks?status=closed')

    expect(await screen.findByText('Fix crash on logout')).toBeInTheDocument()
    expect(screen.queryByText('Unhandled null check')).not.toBeInTheDocument()
  })

  it('updates the URL and the table when the status filter changes', async () => {
    mockEndpoints()
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Unhandled null check')

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    await user.click(await screen.findByRole('option', { name: 'Đã đóng' }))

    await waitFor(() => {
      expect(screen.queryByText('Unhandled null check')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Fix crash on logout')).toBeInTheDocument()
  })

  it('shows the empty state when there is no feedback', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks`, () => HttpResponse.json([])),
      http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json([])),
    )
    renderPage()

    expect(await screen.findByText('Không có feedback nào phù hợp.')).toBeInTheDocument()
  })

  it('navigates to the feedback detail page when a row is clicked', async () => {
    mockEndpoints()
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Unhandled null check')

    await user.click(screen.getByText('Unhandled null check'))

    expect(await screen.findByText('Detail page')).toBeInTheDocument()
  })
})
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `pnpm test src/pages/feedbacks/index.test.tsx`
Expected: FAIL — `./index` (`src/pages/feedbacks/index.tsx`) doesn't exist yet.

**Known jsdom gotcha to expect later in this task:** once the component exists and the "updates the URL and the table when the status filter changes" test actually opens the Radix `Select` dropdown, it may fail with something like `target.hasPointerCapture is not a function` or `scrollIntoView is not a function` — jsdom doesn't implement these browser APIs, and Radix Select's internals call them on open/select. If you hit this, add to `src/test/setup.ts` (append, don't remove the existing MSW/jest-dom lines):
```ts
window.HTMLElement.prototype.hasPointerCapture = () => false
window.HTMLElement.prototype.releasePointerCapture = () => {}
window.HTMLElement.prototype.scrollIntoView = () => {}
```
Only add this if you actually observe the failure — don't add it speculatively if the test passes without it.

- [ ] **Step 4: Implement `FeedbacksPage`**

Create `src/pages/feedbacks/index.tsx`:

```tsx
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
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
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_OPTIONS[0])

  const statusParam = searchParams.get('status')
  const priorityParam = searchParams.get('priority')
  const status = isFeedbackStatus(statusParam) ? statusParam : undefined
  const priority = isFeedbackPriority(priorityParam) ? priorityParam : undefined

  useEffect(() => {
    setPage(1)
  }, [status, priority])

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
  const pagedFeedbacks = allFeedbacks.slice((page - 1) * pageSize, page * pageSize)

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
      <h1 className="text-2xl font-semibold">Feedbacks</h1>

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
        errorMessage={feedbacksQuery.error?.message.join(' ') ?? 'Không tải được danh sách feedback.'}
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
            Trang {page} / {pageCount}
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
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm test src/pages/feedbacks/index.test.tsx`
Expected: `Test Files 1 passed (1)`, `Tests 5 passed (5)`, exit code 0.

If a selector doesn't match the real rendered DOM (e.g. Radix renders the option text slightly differently), fix the *test* to match correct real behavior — don't change the component just to satisfy a guessed selector. The assertions' intent (documented in each test's name) is what must hold, not the exact query API used to reach it.

- [ ] **Step 6: Run the full unit/component suite and type-check**

Run: `pnpm test`
Expected: `Test Files 7 passed (7)`, `Tests 15 passed (15)`, exit code 0. (Pre-existing baseline: 3 files / 4 tests — `utils.test.ts`, `server.test.ts`, `button.test.tsx`. Plus this branch: Task 1's `feedback.service.test.ts` (3 tests), Task 2's `TableData.test.tsx` (2 tests), Task 4's `feedback-detail/index.test.tsx` (1 test), and this task's `feedbacks/index.test.tsx` (5 tests) — 4 files / 11 tests. Total: 7 files / 15 tests.)

Run: `pnpm build`
Expected: exits 0.

- [ ] **Step 7: Commit**

```bash
git add src/pages/feedbacks/index.tsx src/pages/feedbacks/index.test.tsx
git commit -m "feat: implement FeedbacksPage with URL-synced filters, table, and pagination"
```

If Step 3's jsdom polyfill was needed, include it in a **separate** commit (it's a distinct, reusable test-infra fix, not part of the feature itself):
```bash
git add src/test/setup.ts
git commit -m "test: polyfill pointer-capture/scrollIntoView for Radix Select in jsdom"
```

---

### Task 6: Playwright E2E — status filter survives a real page reload

**Files:**
- Create: `e2e/feedbacks-filter.spec.ts`

**Interfaces:**
- Consumes: the real running backend (`http://localhost:3000`) and dev server (`http://localhost:5173`, same as the existing `e2e/smoke.spec.ts`). Exact strings from real pages: login labels `Tài khoản` / `Mật khẩu`, button `Đăng nhập` (`src/pages/login/index.tsx`); gate label `Mật khẩu truy cập`, button `Tiếp tục` (`src/pages/gate/index.tsx`); nav link `Feedbacks` (Task 4); filter `aria-label="Trạng thái"` and option label `Mở` (Task 5, Task 3's `FEEDBACK_STATUS_LABEL.open`).

This is the test the original user request was specifically about: confirm the filter survives an actual browser reload, not just a React state check.

- [ ] **Step 1: Confirm the backend has the test account and no leftover state that would break the test**

Run:
```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/health
```
Expected: `200`. If not 200, start the backend before continuing — this test needs it, same as the existing `e2e/smoke.spec.ts` needs the dev server.

The `plan-verify-dev` / `NewTestPass123` account (developer role) has zero feedback assigned (confirmed during spec research) — the test below relies on that to assert the empty state renders, then only checks the URL/reload behavior, not real row data. If someone has since assigned feedback to this account, the empty-state assertion will fail; if that happens, drop that one assertion rather than trying to fix the account's state (out of scope for this task).

- [ ] **Step 2: Write the E2E test**

Create `e2e/feedbacks-filter.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

test('feedback status filter persists through a real page reload', async ({ page }) => {
  await page.goto('/gate')
  await page.getByLabel('Mật khẩu truy cập').fill('Hivelab123@')
  await page.getByRole('button', { name: 'Tiếp tục' }).click()

  await page.getByLabel('Tài khoản').fill('plan-verify-dev')
  await page.getByLabel('Mật khẩu').fill('NewTestPass123')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()

  await page.getByRole('link', { name: 'Feedbacks' }).click()
  await expect(page).toHaveURL(/\/feedbacks$/)
  await expect(page.getByText('Không có feedback nào phù hợp.')).toBeVisible()

  await page.getByRole('combobox', { name: 'Trạng thái' }).click()
  await page.getByRole('option', { name: 'Mở' }).click()
  await expect(page).toHaveURL(/status=open/)

  await page.reload()
  await expect(page).toHaveURL(/status=open/)
  await expect(page.getByRole('combobox', { name: 'Trạng thái' })).toContainText('Mở')
})
```

- [ ] **Step 3: Run the test and verify it passes**

Run: `pnpm test:e2e`
Expected: `2 passed` (the pre-existing gate smoke test plus this one), exit code 0.

If a selector doesn't match (e.g. the combobox's visible text after reload isn't exactly `Mở` because of how `SelectValue` renders), inspect the actual page (Playwright's trace/error output shows the real DOM) and fix the test's selector to match correct real behavior — don't change the app to fit a guessed selector.

- [ ] **Step 4: Commit**

```bash
git add e2e/feedbacks-filter.spec.ts
git commit -m "test: add Playwright E2E test for the feedback status filter surviving reload"
```

---

### Task 7: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Lint**

Run: `pnpm lint`
Expected: exits 0, 0 errors. Warnings should match the pre-existing baseline (3 warnings: `src/components/TableData.tsx`, `src/components/ui/badge.tsx`, `src/components/ui/button.tsx`) — no new warnings from this branch's files.

- [ ] **Step 2: Type-check + build**

Run: `pnpm build`
Expected: exits 0.

- [ ] **Step 3: Full unit/component suite**

Run: `pnpm test`
Expected: `Test Files 7 passed (7)`, `Tests 15 passed (15)`, exit code 0 (same total as Task 5 — Task 6 only added an E2E spec, no unit/component tests). If the actual count differs, treat that as a signal something regressed or was missed, not just a number to update.

- [ ] **Step 4: Full E2E suite**

Run: `pnpm test:e2e`
Expected: `2 passed`, exit code 0.

- [ ] **Step 5: Manual sanity check with the reviewer account**

The `plan-verify-dev` account has no feedback, so it never exercises real row data end-to-end. Log in as `HV0035` / `Hivelab123@` (reviewer — **do not change this password**, it must stay untouched for other tests/manual verification that depend on it) via `pnpm dev`, either manually in a browser or by reusing Playwright interactively. Confirm: `/feedbacks` shows the one real feedback ("Unhandled null check in login form") with its real issue title ("Fix login redirect loop") resolved correctly, status/priority badges render, and clicking the row navigates to the `/feedbacks/:id` placeholder without error. Note in your report whether you did this via a real browser or a throwaway Playwright script (don't add a permanent E2E test for this — HV0035's data is real backend state, not fixture data suitable for a repeatable test).
