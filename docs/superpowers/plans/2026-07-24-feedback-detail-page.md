# Feedback Detail Page (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/feedbacks/:feedbackId` placeholder with a real detail page: view feedback + related issue/repository/reviewer, and edit title/description/status/priority per the design in `docs/superpowers/specs/2026-07-24-feedback-detail-page-design.md` (Phase 1 — no comments/assignee UI/attachments/realtime).

**Architecture:** Reviewer can edit all 4 fields; Developer can only edit `status`, gated client-side by `GET /settings/permissions`'s `allowDeveloperUpdateStatus` (whether the developer is actually *assigned* to this feedback is not knowable from the FE — no endpoint exposes it — so that check is left entirely to the backend's `403`). The page reads via 4 parallel queries (feedback, its issue, that issue's repository, all users for name lookups) plus permission settings, and edits via a single `react-hook-form` + `zod` form whose visible fields differ by role but whose submit handler always sends only the fields that role is allowed to change.

**Tech Stack:** react-hook-form, zod, @hookform/resolvers, @tanstack/react-query, radix-ui (Select via shadcn wrapper), react-router-dom, date-fns, Vitest/RTL/MSW.

## Global Constraints

- Follow the approved spec verbatim: `docs/superpowers/specs/2026-07-24-feedback-detail-page-design.md`. Out of scope: comments, assignee management UI, attachments, real-time updates.
- Real, verified response shapes (via curl against the local backend) — use these exact types, do not guess:
  - `GET /feedbacks/{id}` returns the same shape as `GET /feedbacks` list items. **`description` is nullable** (`string | null`) — verified: a feedback created without a description returns `"description":null`. `src/types/feedback.ts` currently declares `description: string` (non-nullable) — **this is wrong and must be corrected**.
  - `PATCH /feedbacks/{id}` body `{ title?, description?, status?, priority? }` (no `closedAt` — server sets it automatically when `status` becomes `closed`), returns the updated `Feedback`, status 200.
  - `GET /feedbacks/{id}` for a Developer without view permission returns `403` with `{"message":"Bạn không có quyền truy cập feedback này.","error":"Forbidden","statusCode":403}` — `message` is a plain string here (not an array), but `src/lib/axios.ts` already normalizes both shapes into `ApiErrorBody.message: string[]`, no changes needed there.
  - `GET /issues/{id}` returns the same `Issue` shape as the list endpoint (type already correct from a prior task).
  - `GET /repositories/{id}` returns the same `Repository` shape as the list endpoint (type already correct).
  - `GET /settings/permissions` (any authenticated role, not Reviewer-only — only its `PATCH` is Reviewer-only) returns: `{ id, developerFeedbackVisibility: 'assigned_only'|'same_project'|'all_developers', allowDeveloperViewDeveloperList: boolean, allowDeveloperUpdateStatus: boolean, updatedBy, updatedAt }`.
- Backend gap (not FE's to fix, documented in the spec): there is no way for the FE to know which developers are assigned to a feedback — `GET /feedbacks`/`GET /feedbacks/{id}` don't include it and there's no `GET /feedbacks/{id}/assignees`. This is why assignee UI is out of scope for this plan.
- Package manager pnpm. Tests: co-located `*.test.ts(x)`, using `@/test/msw/server` to mock endpoints. `onUnhandledRequest: 'error'` is set globally in `src/test/setup.ts`.
- Zod schema style: plain field constraints, no `.refine()`/`.superRefine()` needed here (no cross-field conditional validation, unlike the create-page form).
- `react-hook-form` is `^7.80.0` — supports the `values` option on `useForm` (reactively resyncs the form when the object passed to `values` changes by reference; distinct from `defaultValues`, which only applies once). Use it so the form re-populates after a successful save without a manual `reset()` call. **Must be wrapped in `useMemo` keyed on the source query's `data`** — a fresh inline object literal every render would make `values` change identity on every render (react-query keeps `data`'s reference stable via structural sharing when the content hasn't changed, so memoizing on `[data]` only recomputes when the content actually changes).
- Repo has git. Work in an isolated worktree/branch (see `superpowers:using-git-worktrees`); each task ends with its own commit (stage only the files that task created/modified, never a blanket `git add -A`).
- Real accounts for manual verification: `HV0035` / `Hivelab123@` (reviewer, do not change this password) and `plan-verify-dev` / `NewTestPass123` (developer).

---

### Task 1: Types + services for feedback detail/update, issue/repository single-fetch, permission settings

**Files:**
- Modify: `src/types/feedback.ts`
- Modify: `src/services/feedback.service.ts`
- Modify: `src/services/feedback.service.test.ts`
- Modify: `src/services/issue.service.ts`
- Modify: `src/services/repository.service.ts`
- Modify: `src/services/repository.service.test.ts`
- Create: `src/types/permission-settings.ts`
- Create: `src/services/permission-settings.service.ts`
- Create: `src/services/permission-settings.service.test.ts`

**Interfaces:**
- Consumes: `api` from `src/lib/axios.ts`.
- Produces: corrected `Feedback` (`description: string | null`), `UpdateFeedbackPayload` (`src/types/feedback.ts`); `PermissionSettings`, `DeveloperFeedbackVisibility` (`src/types/permission-settings.ts`); `feedbackService.getById()`, `.update()`; `issueService.getById()`; `repositoryService.getById()`; `permissionSettingsService.get()` — all consumed by Task 2's hooks.

- [ ] **Step 1: Fix `Feedback.description` nullability and add `UpdateFeedbackPayload`**

Replace the full contents of `src/types/feedback.ts` with:

```ts
export type FeedbackStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type FeedbackPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface Feedback {
  id: string
  issueId: string
  reviewerId: string
  title: string
  description: string | null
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

export interface CreateFeedbackPayload {
  issueId: string
  title: string
  description?: string
  priority?: FeedbackPriority
  assigneeIds?: string[]
}

export interface UpdateFeedbackPayload {
  title?: string
  description?: string
  status?: FeedbackStatus
  priority?: FeedbackPriority
}
```

- [ ] **Step 2: Create the permission settings type**

Create `src/types/permission-settings.ts`:

```ts
export type DeveloperFeedbackVisibility = 'assigned_only' | 'same_project' | 'all_developers'

export interface PermissionSettings {
  id: string
  developerFeedbackVisibility: DeveloperFeedbackVisibility
  allowDeveloperViewDeveloperList: boolean
  allowDeveloperUpdateStatus: boolean
  updatedBy: string
  updatedAt: string
}
```

- [ ] **Step 3: Add `getById` and `update` to the feedback service**

Replace the full contents of `src/services/feedback.service.ts` with:

```ts
import { api } from '@/lib/axios'
import type {
  CreateFeedbackPayload,
  Feedback,
  FeedbackListParams,
  UpdateFeedbackPayload,
} from '@/types/feedback'

export const feedbackService = {
  async list(params: FeedbackListParams): Promise<Feedback[]> {
    const { data } = await api.get<Feedback[]>('/feedbacks', { params })
    return data
  },

  async getById(id: string): Promise<Feedback> {
    const { data } = await api.get<Feedback>(`/feedbacks/${id}`)
    return data
  },

  async create(payload: CreateFeedbackPayload): Promise<Feedback> {
    const { data } = await api.post<Feedback>('/feedbacks', payload)
    return data
  },

  async update(id: string, payload: UpdateFeedbackPayload): Promise<Feedback> {
    const { data } = await api.patch<Feedback>(`/feedbacks/${id}`, payload)
    return data
  },
}
```

- [ ] **Step 4: Add `getById` to the issue service**

Replace the full contents of `src/services/issue.service.ts` with:

```ts
import { api } from '@/lib/axios'
import type { CreateIssuePayload, Issue } from '@/types/issue'

export const issueService = {
  async list(): Promise<Issue[]> {
    const { data } = await api.get<Issue[]>('/issues')
    return data
  },

  async getById(id: string): Promise<Issue> {
    const { data } = await api.get<Issue>(`/issues/${id}`)
    return data
  },

  async create(payload: CreateIssuePayload): Promise<Issue> {
    const { data } = await api.post<Issue>('/issues', payload)
    return data
  },
}
```

- [ ] **Step 5: Add `getById` to the repository service**

Replace the full contents of `src/services/repository.service.ts` with:

```ts
import { api } from '@/lib/axios'
import type { CreateRepositoryPayload, Repository } from '@/types/repository'

export const repositoryService = {
  async list(): Promise<Repository[]> {
    const { data } = await api.get<Repository[]>('/repositories')
    return data
  },

  async getById(id: string): Promise<Repository> {
    const { data } = await api.get<Repository>(`/repositories/${id}`)
    return data
  },

  async create(payload: CreateRepositoryPayload): Promise<Repository> {
    const { data } = await api.post<Repository>('/repositories', payload)
    return data
  },
}
```

- [ ] **Step 6: Create the permission settings service**

Create `src/services/permission-settings.service.ts`:

```ts
import { api } from '@/lib/axios'
import type { PermissionSettings } from '@/types/permission-settings'

export const permissionSettingsService = {
  async get(): Promise<PermissionSettings> {
    const { data } = await api.get<PermissionSettings>('/settings/permissions')
    return data
  },
}
```

- [ ] **Step 7: Write the failing tests for all the new service functions**

In `src/services/feedback.service.test.ts`, add these two `describe` blocks (keep every existing block exactly as-is — the file already imports `describe`, `expect`, `it`, `http`, `HttpResponse`, `api`, `server`, `feedbackService`, `issueService`):

```ts
describe('feedbackService.getById', () => {
  it('fetches a single feedback by id', async () => {
    const feedback = {
      id: 'f1',
      issueId: 'issue-1',
      reviewerId: 'r1',
      title: 'Feedback 1',
      description: null,
      status: 'open',
      priority: 'medium',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      closedAt: null,
    }
    server.use(http.get(`${api.defaults.baseURL}/feedbacks/f1`, () => HttpResponse.json(feedback)))

    const result = await feedbackService.getById('f1')

    expect(result).toEqual(feedback)
  })
})

describe('feedbackService.update', () => {
  it('patches the payload and returns the updated feedback', async () => {
    const updated = {
      id: 'f1',
      issueId: 'issue-1',
      reviewerId: 'r1',
      title: 'Updated title',
      description: null,
      status: 'in_progress',
      priority: 'medium',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      closedAt: null,
    }
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/f1`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ title: 'Updated title', status: 'in_progress' })
        return HttpResponse.json(updated)
      }),
    )

    const result = await feedbackService.update('f1', {
      title: 'Updated title',
      status: 'in_progress',
    })

    expect(result).toEqual(updated)
  })
})

describe('issueService.getById', () => {
  it('fetches a single issue by id', async () => {
    const issue = {
      id: 'issue-1',
      repoId: 'repo-1',
      issueUrl: null,
      issueTitle: 'Issue 1',
      issueIid: null,
      issueCreatedAt: null,
      issueStatus: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    server.use(http.get(`${api.defaults.baseURL}/issues/issue-1`, () => HttpResponse.json(issue)))

    const result = await issueService.getById('issue-1')

    expect(result).toEqual(issue)
  })
})
```

In `src/services/repository.service.test.ts`, add (the file already has a `REPOSITORY` const with `id: 'repo-1'` — reuse it):

```ts
describe('repositoryService.getById', () => {
  it('fetches a single repository by id', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/repositories/repo-1`, () => HttpResponse.json(REPOSITORY)),
    )

    const repository = await repositoryService.getById('repo-1')

    expect(repository).toEqual(REPOSITORY)
  })
})
```

Create `src/services/permission-settings.service.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { permissionSettingsService } from './permission-settings.service'

const PERMISSION_SETTINGS = {
  id: 'settings-1',
  developerFeedbackVisibility: 'assigned_only',
  allowDeveloperViewDeveloperList: false,
  allowDeveloperUpdateStatus: true,
  updatedBy: 'reviewer-1',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('permissionSettingsService.get', () => {
  it('fetches the current permission settings', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/settings/permissions`, () =>
        HttpResponse.json(PERMISSION_SETTINGS),
      ),
    )

    const settings = await permissionSettingsService.get()

    expect(settings).toEqual(PERMISSION_SETTINGS)
  })
})
```

- [ ] **Step 8: Run the tests to verify they pass**

Run: `pnpm test src/services/feedback.service.test.ts src/services/repository.service.test.ts src/services/permission-settings.service.test.ts`
Expected: all pass, exit code 0.

- [ ] **Step 9: Run the full suite and type-check**

Run: `pnpm test` — expect all pass (confirm the real count from output; baseline before this task is 11 files / 31 tests, this task adds 1 new file with 1 test plus 4 new `describe` blocks with 1 test each in existing files).
Run: `pnpm build` — expect exit 0.

- [ ] **Step 10: Commit**

```bash
git add src/types/feedback.ts src/types/permission-settings.ts src/services/feedback.service.ts src/services/feedback.service.test.ts src/services/issue.service.ts src/services/repository.service.ts src/services/repository.service.test.ts src/services/permission-settings.service.ts src/services/permission-settings.service.test.ts
git commit -m "feat: add feedback getById/update, issue/repository getById, permission settings service"
```

---

### Task 2: React Query hooks for feedback detail/update, single issue/repository, permission settings

**Files:**
- Modify: `src/hooks/useFeedbacks.ts`
- Modify: `src/hooks/useRepositories.ts`
- Create: `src/hooks/useSettings.ts`

**Interfaces:**
- Consumes: `feedbackService`, `issueService`, `repositoryService`, `permissionSettingsService` (Task 1).
- Produces: `useFeedbackQuery(feedbackId)`, `useIssueQuery(issueId)`, `useUpdateFeedbackMutation(feedbackId)` (`useFeedbacks.ts`); `useRepositoryQuery(repositoryId)` (`useRepositories.ts`); `usePermissionSettingsQuery()` (`useSettings.ts`) — all consumed by Task 3's `FeedbackDetailPage`.

No dedicated hook tests in this task — these are thin query/mutation wrappers with no orchestration logic (unlike `useCreateFeedbackMutation`, which got its own test because it sequences up to 3 API calls). They're exercised indirectly through Task 3's page-level MSW tests, matching how `useRepositoriesQuery`/`useUsersQuery` have no tests of their own today.

- [ ] **Step 1: Add `useFeedbackQuery`, `useIssueQuery`, and `useUpdateFeedbackMutation` to `useFeedbacks.ts`**

In `src/hooks/useFeedbacks.ts`, change the type-only import line from:

```ts
import type { Feedback, FeedbackListParams, FeedbackPriority } from '@/types/feedback'
```

to:

```ts
import type {
  Feedback,
  FeedbackListParams,
  FeedbackPriority,
  UpdateFeedbackPayload,
} from '@/types/feedback'
```

Then add these functions after `useIssuesQuery` (right before the `NewRepositoryInput` type block):

```ts
export function useFeedbackQuery(feedbackId: string) {
  return useQuery<Feedback, ApiErrorBody>({
    queryKey: ['feedbacks', feedbackId],
    queryFn: () => feedbackService.getById(feedbackId),
  })
}

export function useIssueQuery(issueId: string | undefined) {
  return useQuery<Issue, ApiErrorBody>({
    queryKey: ['issues', issueId],
    queryFn: () => issueService.getById(issueId as string),
    enabled: !!issueId,
  })
}
```

And add this after `useCreateFeedbackMutation` (end of file):

```ts

export function useUpdateFeedbackMutation(feedbackId: string) {
  const queryClient = useQueryClient()

  return useMutation<Feedback, ApiErrorBody, UpdateFeedbackPayload>({
    mutationFn: (payload) => feedbackService.update(feedbackId, payload),
    onSuccess: (feedback) => {
      queryClient.setQueryData(['feedbacks', feedbackId], feedback)
      queryClient.invalidateQueries({ queryKey: ['feedbacks'] })
    },
  })
}
```

`useIssueQuery` takes `string | undefined` and uses `enabled: !!issueId` because the page won't know the issue id until the feedback itself has loaded — this lets the hook be called unconditionally (required by the Rules of Hooks) while only firing the request once an id exists.

- [ ] **Step 2: Add `useRepositoryQuery` to `useRepositories.ts`**

Append to `src/hooks/useRepositories.ts`:

```ts

export function useRepositoryQuery(repositoryId: string | undefined) {
  return useQuery<Repository, ApiErrorBody>({
    queryKey: ['repositories', repositoryId],
    queryFn: () => repositoryService.getById(repositoryId as string),
    enabled: !!repositoryId,
  })
}
```

- [ ] **Step 3: Create `useSettings.ts`**

Create `src/hooks/useSettings.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { permissionSettingsService } from '@/services/permission-settings.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { PermissionSettings } from '@/types/permission-settings'

export function usePermissionSettingsQuery() {
  return useQuery<PermissionSettings, ApiErrorBody>({
    queryKey: ['settings', 'permissions'],
    queryFn: permissionSettingsService.get,
  })
}
```

- [ ] **Step 4: Run the full suite and type-check**

Run: `pnpm test` — expect the same pass count as after Task 1 (this task adds no new tests, just hooks not yet consumed by any component).
Run: `pnpm build` — expect exit 0. Pay attention here: `issueId as string` / `repositoryId as string` inside the disabled-until-truthy queries must actually compile — if `tsc` complains, double check the `enabled: !!issueId` / `enabled: !!repositoryId` lines are present (they justify the assertion by guaranteeing `queryFn` never runs with `undefined`).

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useFeedbacks.ts src/hooks/useRepositories.ts src/hooks/useSettings.ts
git commit -m "feat: add feedback/issue/repository single-item and permission settings query hooks"
```

---

### Task 3: `FeedbackDetailPage` (view + role-gated edit)

**Files:**
- Modify: `src/pages/feedbacks/columns.tsx` (export the badge variant maps)
- Create: `src/pages/feedback-detail/feedback-edit-form-schema.ts`
- Modify: `src/pages/feedback-detail/index.tsx` (full rewrite, replacing the placeholder)
- Modify: `src/pages/feedback-detail/index.test.tsx` (full rewrite, replacing the placeholder test)

**Interfaces:**
- Consumes: `useMeQuery` (`src/hooks/useAuth.ts`); `useFeedbackQuery`, `useIssueQuery`, `useUpdateFeedbackMutation` (Task 2, `useFeedbacks.ts`); `useRepositoryQuery` (Task 2); `usePermissionSettingsQuery` (Task 2); `useUsersQuery` (`src/hooks/useUsers.ts`, already exists); `FEEDBACK_STATUS_LABEL`, `FEEDBACK_PRIORITY_LABEL` (`src/constants/constant.tsx`); `PATHS.feedbacks` (`src/routes/paths.ts`); `STATUS_BADGE_VARIANT`, `PRIORITY_BADGE_VARIANT` (this task, exported from `src/pages/feedbacks/columns.tsx`).
- Produces: `FeedbackDetailPage` (already wired into `routes/index.tsx` from a prior task — no routing changes needed here). `feedbackEditFormSchema`, `FeedbackEditFormValues`.

- [ ] **Step 1: Export the badge variant maps from `columns.tsx`**

In `src/pages/feedbacks/columns.tsx`, change:

```ts
const STATUS_BADGE_VARIANT: Record<FeedbackStatus, BadgeVariant> = {
```

to:

```ts
export const STATUS_BADGE_VARIANT: Record<FeedbackStatus, BadgeVariant> = {
```

and change:

```ts
const PRIORITY_BADGE_VARIANT: Record<FeedbackPriority, BadgeVariant> = {
```

to:

```ts
export const PRIORITY_BADGE_VARIANT: Record<FeedbackPriority, BadgeVariant> = {
```

Leave everything else in the file unchanged.

- [ ] **Step 2: Write the form schema**

Create `src/pages/feedback-detail/feedback-edit-form-schema.ts`:

```ts
import { z } from 'zod'

export const feedbackEditFormSchema = z.object({
  title: z.string().min(1, 'Vui lòng nhập tiêu đề feedback'),
  description: z.string().optional(),
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
})

export type FeedbackEditFormValues = z.infer<typeof feedbackEditFormSchema>
```

This single schema backs both roles' forms — a Developer's form only *renders* the `status` field, but `title`/`description`/`priority` stay populated from the loaded feedback via `values` (see Step 4), so validation still passes; the Developer's submit handler only picks `status` back out before calling the mutation (Step 4).

- [ ] **Step 3: Write the failing tests**

Create `src/pages/feedback-detail/index.test.tsx` (replaces the old placeholder test file):

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { FeedbackDetailPage } from './index'

const FEEDBACK = {
  id: 'feedback-1',
  issueId: 'issue-1',
  reviewerId: 'reviewer-1',
  title: 'Original title',
  description: 'Original description',
  status: 'open',
  priority: 'medium',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  closedAt: null,
}
const ISSUE = {
  id: 'issue-1',
  repoId: 'repo-1',
  issueUrl: null,
  issueTitle: 'Issue title',
  issueIid: null,
  issueCreatedAt: null,
  issueStatus: null,
  createdAt: '',
  updatedAt: '',
}
const REPOSITORY = {
  id: 'repo-1',
  name: 'test-repo',
  gitlabProjectUrl: null,
  description: null,
  createdAt: '',
  updatedAt: '',
}
const USERS = [
  {
    id: 'reviewer-1',
    username: 'reviewer1',
    email: 'reviewer1@example.com',
    name: 'Reviewer One',
    role: 'reviewer',
    accountStatus: 'active',
    avatarUrl: null,
    mustChangePassword: false,
    createdAt: '',
  },
]
const PERMISSION_SETTINGS = {
  id: 'settings-1',
  developerFeedbackVisibility: 'assigned_only',
  allowDeveloperViewDeveloperList: false,
  allowDeveloperUpdateStatus: true,
  updatedBy: 'reviewer-1',
  updatedAt: '',
}

function mockReferenceData(feedback = FEEDBACK) {
  server.use(
    http.get(`${api.defaults.baseURL}/feedbacks/feedback-1`, () => HttpResponse.json(feedback)),
    http.get(`${api.defaults.baseURL}/issues/issue-1`, () => HttpResponse.json(ISSUE)),
    http.get(`${api.defaults.baseURL}/repositories/repo-1`, () => HttpResponse.json(REPOSITORY)),
    http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(USERS)),
    http.get(`${api.defaults.baseURL}/settings/permissions`, () =>
      HttpResponse.json(PERMISSION_SETTINGS),
    ),
  )
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/feedbacks/feedback-1']}>
        <Routes>
          <Route path="/feedbacks/:feedbackId" element={<FeedbackDetailPage />} />
          <Route path="/feedbacks" element={<div>Feedbacks list page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('FeedbackDetailPage', () => {
  it('shows feedback details and the edit button for a reviewer', async () => {
    mockReferenceData()
    renderPage()

    expect(await screen.findByText('Original title')).toBeInTheDocument()
    expect(screen.getByText('Original description')).toBeInTheDocument()
    expect(screen.getByText('Mở')).toBeInTheDocument()
    expect(screen.getByText('Trung bình')).toBeInTheDocument()
    expect(await screen.findByText('Issue title')).toBeInTheDocument()
    expect(screen.getByText('test-repo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chỉnh sửa' })).toBeInTheDocument()
  })

  it('lets a reviewer edit all fields and shows the updated view after saving', async () => {
    mockReferenceData()
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/feedback-1`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({
          title: 'Updated title',
          description: 'Original description',
          status: 'in_progress',
          priority: 'high',
        })
        return HttpResponse.json({
          ...FEEDBACK,
          ...(body as object),
          updatedAt: '2026-01-02T00:00:00.000Z',
        })
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Original title')

    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    const titleInput = screen.getByLabelText('Tiêu đề')
    await user.clear(titleInput)
    await user.type(titleInput, 'Updated title')
    await user.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    await user.click(screen.getByRole('option', { name: 'Đang xử lý' }))
    await user.click(screen.getByRole('combobox', { name: 'Độ ưu tiên' }))
    await user.click(screen.getByRole('option', { name: 'Cao' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Updated title')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()
  })

  it('lets a developer with permission edit only the status', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-1', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData()
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/feedback-1`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ status: 'resolved' })
        return HttpResponse.json({ ...FEEDBACK, status: 'resolved' })
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Original title')

    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    expect(screen.queryByLabelText('Tiêu đề')).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    await user.click(screen.getByRole('option', { name: 'Đã giải quyết' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument(),
    )
  })

  it('hides the edit button for a developer when status updates are disabled', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-1', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData()
    server.use(
      http.get(`${api.defaults.baseURL}/settings/permissions`, () =>
        HttpResponse.json({ ...PERMISSION_SETTINGS, allowDeveloperUpdateStatus: false }),
      ),
    )
    renderPage()

    await screen.findByText('Original title')
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa' })).not.toBeInTheDocument()
  })

  it('shows a permission-denied message and nothing else on a 403', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/feedbacks/feedback-1`, () =>
        HttpResponse.json(
          {
            message: 'Bạn không có quyền truy cập feedback này.',
            error: 'Forbidden',
            statusCode: 403,
          },
          { status: 403 },
        ),
      ),
    )
    renderPage()

    expect(
      await screen.findByText('Bạn không có quyền truy cập feedback này.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Original title')).not.toBeInTheDocument()
  })

  it('shows an inline error and stays in edit mode when saving is rejected', async () => {
    mockReferenceData()
    server.use(
      http.patch(`${api.defaults.baseURL}/feedbacks/feedback-1`, () =>
        HttpResponse.json(
          {
            message: 'Bạn chưa được assign vào feedback này.',
            error: 'Forbidden',
            statusCode: 403,
          },
          { status: 403 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Original title')

    await user.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Bạn chưa được assign vào feedback này.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument()
  })
})
```

- [ ] **Step 4: Run the tests to verify they fail**

Run: `pnpm test src/pages/feedback-detail/index.test.tsx`
Expected: FAIL — current `FeedbackDetailPage` is still the placeholder (no "Chỉnh sửa" button, no field rendering).

- [ ] **Step 5: Implement `FeedbackDetailPage`**

Create/replace `src/pages/feedback-detail/index.tsx`:

```tsx
import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { Link, useParams } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FEEDBACK_PRIORITY_LABEL, FEEDBACK_STATUS_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useMeQuery } from '@/hooks/useAuth'
import { useFeedbackQuery, useIssueQuery, useUpdateFeedbackMutation } from '@/hooks/useFeedbacks'
import { useRepositoryQuery } from '@/hooks/useRepositories'
import { useUsersQuery } from '@/hooks/useUsers'
import { usePermissionSettingsQuery } from '@/hooks/useSettings'
import { PRIORITY_BADGE_VARIANT, STATUS_BADGE_VARIANT } from '@/pages/feedbacks/columns'
import type { FeedbackPriority, FeedbackStatus } from '@/types/feedback'
import {
  feedbackEditFormSchema,
  type FeedbackEditFormValues,
} from './feedback-edit-form-schema'

const STATUS_OPTIONS: FeedbackStatus[] = ['open', 'in_progress', 'resolved', 'closed']
const PRIORITY_OPTIONS: FeedbackPriority[] = ['low', 'medium', 'high', 'urgent']

export function FeedbackDetailPage() {
  const { feedbackId } = useParams<{ feedbackId: string }>()
  const [isEditing, setIsEditing] = useState(false)

  const meQuery = useMeQuery()
  const feedbackQuery = useFeedbackQuery(feedbackId)
  const issueQuery = useIssueQuery(feedbackQuery.data?.issueId)
  const repositoryQuery = useRepositoryQuery(issueQuery.data?.repoId)
  const usersQuery = useUsersQuery()
  const permissionSettingsQuery = usePermissionSettingsQuery()
  const updateFeedbackMutation = useUpdateFeedbackMutation(feedbackId)

  const feedback = feedbackQuery.data
  const formValues = useMemo(
    () =>
      feedback
        ? {
            title: feedback.title,
            description: feedback.description ?? '',
            status: feedback.status,
            priority: feedback.priority,
          }
        : undefined,
    [feedback],
  )

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FeedbackEditFormValues>({
    resolver: zodResolver(feedbackEditFormSchema),
    values: formValues,
  })

  if (feedbackQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (feedbackQuery.isError) {
    const message =
      feedbackQuery.error.statusCode === 403
        ? 'Bạn không có quyền truy cập feedback này.'
        : 'Không tìm thấy feedback.'
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-sm text-muted-foreground">{message}</p>
          <Button asChild variant="outline">
            <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!feedback) {
    return null
  }

  const role = meQuery.data?.role
  const canEdit =
    role === 'reviewer' ||
    (role === 'developer' && permissionSettingsQuery.data?.allowDeveloperUpdateStatus === true)

  const userName = (userId: string) =>
    usersQuery.data?.find((user) => user.id === userId)?.name ?? '—'

  const onCancel = () => {
    reset()
    setIsEditing(false)
  }

  const onSubmitReviewer = (values: FeedbackEditFormValues) => {
    updateFeedbackMutation.mutate(
      {
        title: values.title,
        description: values.description ?? '',
        status: values.status,
        priority: values.priority,
      },
      {
        onSuccess: () => setIsEditing(false),
        onError: (error) => setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  const onSubmitDeveloper = (values: FeedbackEditFormValues) => {
    updateFeedbackMutation.mutate(
      { status: values.status },
      {
        onSuccess: () => setIsEditing(false),
        onError: (error) => setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="outline" className="w-fit">
        <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
      </Button>

      <Card>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-semibold">{feedback.title}</h1>
              <div className="flex gap-2">
                <Badge variant={STATUS_BADGE_VARIANT[feedback.status]}>
                  {FEEDBACK_STATUS_LABEL[feedback.status]}
                </Badge>
                <Badge variant={PRIORITY_BADGE_VARIANT[feedback.priority]}>
                  {FEEDBACK_PRIORITY_LABEL[feedback.priority]}
                </Badge>
              </div>
            </div>
            {!isEditing && canEdit && (
              <Button variant="outline" onClick={() => setIsEditing(true)}>
                Chỉnh sửa
              </Button>
            )}
          </div>

          {isEditing ? (
            <form
              onSubmit={handleSubmit(role === 'reviewer' ? onSubmitReviewer : onSubmitDeveloper)}
              className="flex flex-col gap-4"
            >
              {role === 'reviewer' && (
                <>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="title">Tiêu đề</Label>
                    <Input id="title" {...register('title')} />
                    {errors.title && (
                      <p className="text-sm text-destructive">{errors.title.message}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="description">Mô tả</Label>
                    <Textarea id="description" {...register('description')} />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label>Độ ưu tiên</Label>
                    <Controller
                      control={control}
                      name="priority"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="w-44" aria-label="Độ ưu tiên">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PRIORITY_OPTIONS.map((option) => (
                              <SelectItem key={option} value={option}>
                                {FEEDBACK_PRIORITY_LABEL[option]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </>
              )}

              <div className="flex flex-col gap-2">
                <Label>Trạng thái</Label>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="w-44" aria-label="Trạng thái">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((option) => (
                          <SelectItem key={option} value={option}>
                            {FEEDBACK_STATUS_LABEL[option]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

              <div className="flex gap-2">
                <Button type="submit" disabled={updateFeedbackMutation.isPending}>
                  {updateFeedbackMutation.isPending ? 'Đang lưu...' : 'Lưu'}
                </Button>
                <Button type="button" variant="outline" onClick={onCancel}>
                  Huỷ
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm text-muted-foreground">Mô tả</span>
                <p className="text-sm whitespace-pre-wrap">
                  {feedback.description || 'Không có mô tả.'}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Issue</dt>
                  <dd>
                    {issueQuery.data ? (
                      issueQuery.data.issueUrl ? (
                        <a
                          href={issueQuery.data.issueUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline"
                        >
                          {issueQuery.data.issueTitle}
                        </a>
                      ) : (
                        issueQuery.data.issueTitle
                      )
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Repository</dt>
                  <dd>{repositoryQuery.data?.name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Reviewer</dt>
                  <dd>{userName(feedback.reviewerId)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Ngày tạo</dt>
                  <dd>{format(new Date(feedback.createdAt), 'dd/MM/yyyy HH:mm')}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Cập nhật lần cuối</dt>
                  <dd>{format(new Date(feedback.updatedAt), 'dd/MM/yyyy HH:mm')}</dd>
                </div>
                {feedback.closedAt && (
                  <div>
                    <dt className="text-muted-foreground">Ngày đóng</dt>
                    <dd>{format(new Date(feedback.closedAt), 'dd/MM/yyyy HH:mm')}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `pnpm test src/pages/feedback-detail/index.test.tsx`
Expected: `Test Files 1 passed (1)`, `Tests 6 passed (6)`, exit code 0.

If a selector doesn't match the real rendered DOM, fix the *test* to match correct real behavior — the intent named in each test (reviewer full edit, developer status-only edit, edit button gating, 403 permission-denied, inline error on rejected save) is what must hold, not the exact query API guessed here.

- [ ] **Step 7: Run the full suite, lint, and build**

Run: `pnpm test` — expect all pass (confirm real count; baseline before this task is 12 files / 33 tests after Task 1, this task replaces the 1 placeholder test with 6 new ones — net +5).
Run: `pnpm lint` — expect 0 errors, same pre-existing 3-warning baseline (`TableData.tsx`, `badge.tsx`, `button.tsx`) — no new warnings. Pay attention to `react-hooks/incompatible-library`: if `useForm`'s `watch`/similar shows up, this page doesn't use `watch()` at all (state comes from `isEditing` + role, not a watched field), so it shouldn't trigger the issue found in the create-page task — but check anyway.
Run: `pnpm build` — expect exit 0.

- [ ] **Step 8: Commit**

```bash
git add src/pages/feedbacks/columns.tsx src/pages/feedback-detail/feedback-edit-form-schema.ts src/pages/feedback-detail/index.tsx src/pages/feedback-detail/index.test.tsx
git commit -m "feat: implement FeedbackDetailPage (view + role-gated edit)"
```

---

### Task 4: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Lint**

Run: `pnpm lint`
Expected: exits 0, 0 errors, same pre-existing warning baseline as before this plan (3 warnings) — no new warnings from any file this plan touched.

- [ ] **Step 2: Type-check + build**

Run: `pnpm build`
Expected: exits 0.

- [ ] **Step 3: Full unit/component suite**

Run: `pnpm test`
Expected: all pass, exit code 0. Record the actual `Test Files N passed (N)` / `Tests M passed (M)` counts in your report.

- [ ] **Step 4: Manual sanity check with real accounts**

Log in as `HV0035` / `Hivelab123@` (reviewer) via `pnpm dev`, either in a real browser or a throwaway Playwright script (not a permanent test file — this exercises real backend data, which shouldn't become a repeatable automated test that mutates the DB on every run). Confirm:
- Clicking a row on `/feedbacks` navigates to `/feedbacks/:feedbackId` and shows title, status/priority badges, description, issue/repository/reviewer info, and a "Chỉnh sửa" button.
- Clicking "Chỉnh sửa", changing title/description/status/priority, and clicking "Lưu" updates the view and persists (reload the page, confirm the new values are still there).
- Clicking "Huỷ" while editing discards changes and returns to the original values.

Then log in as `plan-verify-dev` / `NewTestPass123` (developer) and open a feedback this account is **not** assigned to (any of the feedbacks created by the reviewer account during prior sessions' manual verification work): confirm it shows "Bạn không có quyền truy cập feedback này." — this requires `developerFeedbackVisibility` to still be `assigned_only` (verified as the current setting; if it's been changed since, note that in your report instead of treating a pass/fail here as meaningful).

If time allows, also assign this developer to a feedback via a direct API call (`POST /feedbacks/{id}/assignees`, same as done in the prior session's curl exploration) and confirm that feedback *is* viewable, shows only "Trạng thái" as editable (no title/description/priority inputs) when `allowDeveloperUpdateStatus` is `true`, and that changing just the status saves successfully.

Note in your report whether this was done via a real browser or a script, and that it necessarily reads/writes real records in the local dev DB.

- [ ] **Step 5: Update `docs/backend-followups.md` with the missing-assignees-visibility gap**

Append a new numbered section (follow the existing format — see the CORS section for style) documenting: `GET /feedbacks` and `GET /feedbacks/{id}` don't return assignee info, and there's no `GET /feedbacks/{id}/assignees` endpoint, so the FE cannot display who is currently assigned to a feedback. This was already noted in the design spec (`docs/superpowers/specs/2026-07-24-feedback-detail-page-design.md`) but should also live in the followups doc where the rest of the backend gaps are tracked.

Run: `git add docs/backend-followups.md && git commit -m "docs: log missing feedback-assignees visibility as a backend gap"`
