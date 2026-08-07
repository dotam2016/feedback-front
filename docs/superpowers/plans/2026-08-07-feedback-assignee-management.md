# Feedback Detail — Assignee Management (Phase 2a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Người phụ trách" (assignees) section to `/feedbacks/:feedbackId` — any role that can view the feedback sees resolved assignee names; Reviewers get an independent edit control (checkbox list, Save/Cancel) to assign/unassign developers, per `docs/superpowers/specs/2026-08-07-feedback-assignee-management-design.md`.

**Architecture:** The backend now embeds `assignees: [{feedbackId, developerId, createdAt}]` directly on the `Feedback` object (no separate fetch needed to know *who* is assigned). Two problems remain, both solved with new frontend code only (no further backend changes needed — the required backend work, `GET /users/lookup`, is already implemented and verified in the sibling repo `E:/github/project-feedback/backend`, uncommitted there): (1) there's no bulk endpoint to save changes, so saving diffs the checkbox selection against the current assignees and fires sequenced `POST`/`DELETE` calls per developer; (2) `GET /users` (needed to resolve `developerId → name`) is Reviewer-only, so a new `GET /users/lookup?ids=...` (any authenticated role) is used for the read-only name display, while edit mode (Reviewer-only anyway) keeps using `GET /users` for the full active-developer checkbox list.

**Tech Stack:** @tanstack/react-query, radix-ui (Checkbox via shadcn wrapper), Vitest/RTL/MSW. No `react-hook-form`/`zod` — this is a plain checkbox-diff UI, not a validated form.

## Global Constraints

- Follow the approved spec verbatim: `docs/superpowers/specs/2026-08-07-feedback-assignee-management-design.md`. Out of scope: comments/Markdown/attachments (separate spec), real-time updates, notification UI.
- Backend endpoints used, all verified live against `localhost:3000`:
  - `POST /feedbacks/:id/assignees` — body `{ developerId: string }`, returns `{ success: true }`, 201. Reviewer-only (403 otherwise).
  - `DELETE /feedbacks/:id/assignees/:developerId` — returns `{ success: true }`, 200. Reviewer-only.
  - `GET /users/lookup?ids=id1,id2,...` — any authenticated role, returns `{id, name, role, avatarUrl}[]` for only the requested ids (not a full user-list leak). Already implemented + tested in the backend repo (`src/modules/users/{users.controller.ts,users.service.ts}` + new DTOs), 247 backend tests pass, verified via curl for both roles — **but uncommitted there**. This plan touches only `E:/github/project-feedback/front`.
  - `GET /users` (existing, unchanged) — still Reviewer-only, used for the edit-mode developer checkbox list exactly like `src/pages/feedback-create/index.tsx` already does.
- Two "Chỉnh sửa"-style buttons will coexist on the page once this ships (Phase 1's main edit button + this feature's assignee edit button) — **both are always visible simultaneously in view mode**, so reusing the literal label `"Chỉnh sửa"` for the assignee trigger would break every existing `getByRole('button', { name: 'Chỉnh sửa' })` query in `src/pages/feedback-detail/index.test.tsx` (ambiguous match) and would be genuinely ambiguous UX. Use **`"Sửa người phụ trách"`** for the assignee section's edit-trigger button. Its Save (`"Lưu"`) and Cancel (`"Huỷ"`) buttons keep the same generic labels as Phase 1's form — they only render while that section is in edit mode, and no task in this plan exercises both edit modes open at once, so no collision is introduced by this plan's own tests.
- Package manager pnpm. Tests: co-located `*.test.ts(x)`, using `@/test/msw/server` to mock endpoints. `onUnhandledRequest: 'error'` is set globally in `src/test/setup.ts` — a test that must prove "no request was sent" does so by registering no handler for that endpoint and letting an accidental request fail the test.
- Repo has git. Each task ends with its own commit (stage only the files that task created/modified, never a blanket `git add -A`).
- Real accounts for manual verification against the local backend: `HV0035` / `Hivelab123@` (reviewer, never change this password) and `plan-verify-dev` / `NewTestPass123` (developer). Manual verification scripts are throwaway (not committed) — there's no delete API for feedbacks/repositories/issues, but assignees/comments/attachments *can* be cleaned up via their `DELETE` endpoints, so undo any assign/unassign done for manual testing afterward.

---

### Task 1: Types — `Feedback.assignees` and `UserLookup`

**Files:**
- Modify: `src/types/feedback.ts`
- Modify: `src/types/user.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: `FeedbackAssignee` and `Feedback.assignees: FeedbackAssignee[]` (`src/types/feedback.ts`); `UserLookup` (`src/types/user.ts`) — both consumed by every later task.

- [ ] **Step 1: Add `FeedbackAssignee` and `assignees` to `Feedback`**

Replace the full contents of `src/types/feedback.ts` with:

```ts
export type FeedbackStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type FeedbackPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface FeedbackAssignee {
  feedbackId: string
  developerId: string
  createdAt: string
}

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
  assignees: FeedbackAssignee[]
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

- [ ] **Step 2: Add the `UserLookup` type**

Replace the full contents of `src/types/user.ts` with:

```ts
import type { AccountStatus, UserRole } from '@/types/auth'

export interface User {
  id: string
  username: string
  email: string
  name: string
  role: UserRole
  accountStatus: AccountStatus
  avatarUrl: string | null
  mustChangePassword: boolean
  createdAt: string
}

export interface UserLookup {
  id: string
  name: string
  role: UserRole
  avatarUrl: string | null
}
```

- [ ] **Step 3: Type-check**

Run: `pnpm build`
Expected: no type errors. (Existing test fixtures build `Feedback`/`User`-shaped objects as untyped object literals, not `: Feedback` annotations, so they won't fail to compile from the new required field — they'll just be missing `assignees` at runtime until Task 7 updates them. `pnpm build` uses `tsc -b`, the project's actual type-check command per `package.json`.)

- [ ] **Step 4: Commit**

```bash
git add src/types/feedback.ts src/types/user.ts
git commit -m "feat: add Feedback.assignees and UserLookup types"
```

---

### Task 2: `feedback.service.ts` — `assignDeveloper`/`unassignDeveloper`

**Files:**
- Modify: `src/services/feedback.service.ts`
- Modify: `src/services/feedback.service.test.ts`

**Interfaces:**
- Consumes: `api` from `src/lib/axios.ts`.
- Produces: `feedbackService.assignDeveloper(feedbackId: string, developerId: string): Promise<void>`, `feedbackService.unassignDeveloper(feedbackId: string, developerId: string): Promise<void>` — consumed by Task 4's hook.

- [ ] **Step 1: Write the failing tests**

Append to `src/services/feedback.service.test.ts`:

```ts
describe('feedbackService.assignDeveloper', () => {
  it('posts the developerId to the assignees endpoint', async () => {
    let capturedBody: unknown
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks/f1/assignees`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json({ success: true }, { status: 201 })
      }),
    )

    await feedbackService.assignDeveloper('f1', 'dev-1')

    expect(capturedBody).toEqual({ developerId: 'dev-1' })
  })
})

describe('feedbackService.unassignDeveloper', () => {
  it('sends a DELETE to the assignee endpoint for the given developer', async () => {
    let called = false
    server.use(
      http.delete(`${api.defaults.baseURL}/feedbacks/f1/assignees/dev-1`, () => {
        called = true
        return HttpResponse.json({ success: true })
      }),
    )

    await feedbackService.unassignDeveloper('f1', 'dev-1')

    expect(called).toBe(true)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm exec vitest run src/services/feedback.service.test.ts`
Expected: FAIL — `feedbackService.assignDeveloper is not a function` (and same for `unassignDeveloper`).

- [ ] **Step 3: Implement**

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

  async assignDeveloper(feedbackId: string, developerId: string): Promise<void> {
    await api.post(`/feedbacks/${feedbackId}/assignees`, { developerId })
  },

  async unassignDeveloper(feedbackId: string, developerId: string): Promise<void> {
    await api.delete(`/feedbacks/${feedbackId}/assignees/${developerId}`)
  },
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm exec vitest run src/services/feedback.service.test.ts`
Expected: PASS (all tests in the file, including the pre-existing ones).

- [ ] **Step 5: Commit**

```bash
git add src/services/feedback.service.ts src/services/feedback.service.test.ts
git commit -m "feat: add feedbackService.assignDeveloper/unassignDeveloper"
```

---

### Task 3: `user.service.ts` — `lookup(ids)`

**Files:**
- Modify: `src/services/user.service.ts`
- Modify: `src/services/user.service.test.ts`

**Interfaces:**
- Consumes: `api` from `src/lib/axios.ts`; `UserLookup` from Task 1.
- Produces: `userService.lookup(ids: string[]): Promise<UserLookup[]>` — consumed by Task 5's hook.

- [ ] **Step 1: Write the failing test**

Append to `src/services/user.service.test.ts`:

```ts
describe('userService.lookup', () => {
  it('joins ids into a comma-separated query param and returns the resolved users', async () => {
    let capturedUrl: URL | undefined
    const LOOKUP_RESULT = [{ id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null }]
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, ({ request }) => {
        capturedUrl = new URL(request.url)
        return HttpResponse.json(LOOKUP_RESULT)
      }),
    )

    const result = await userService.lookup(['dev-1', 'dev-2'])

    expect(capturedUrl?.searchParams.get('ids')).toBe('dev-1,dev-2')
    expect(result).toEqual(LOOKUP_RESULT)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm exec vitest run src/services/user.service.test.ts`
Expected: FAIL — `userService.lookup is not a function`.

- [ ] **Step 3: Implement**

Replace the full contents of `src/services/user.service.ts` with:

```ts
import { api } from '@/lib/axios'
import type { User, UserLookup } from '@/types/user'

export const userService = {
  async list(): Promise<User[]> {
    const { data } = await api.get<User[]>('/users')
    return data
  },

  async lookup(ids: string[]): Promise<UserLookup[]> {
    const { data } = await api.get<UserLookup[]>('/users/lookup', {
      params: { ids: ids.join(',') },
    })
    return data
  },
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm exec vitest run src/services/user.service.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/services/user.service.ts src/services/user.service.test.ts
git commit -m "feat: add userService.lookup for id-to-name resolution"
```

---

### Task 4: `useFeedbacks.ts` — `useUpdateFeedbackAssigneesMutation`

**Files:**
- Modify: `src/hooks/useFeedbacks.ts`
- Modify: `src/hooks/useFeedbacks.test.tsx`

**Interfaces:**
- Consumes: `feedbackService.assignDeveloper`/`.unassignDeveloper` from Task 2.
- Produces: `useUpdateFeedbackAssigneesMutation(feedbackId: string)` — a `useMutation` whose `.mutate()` takes `{ toAdd: string[]; toRemove: string[] }` and resolves `void` — consumed by Task 6's component.

- [ ] **Step 1: Write the failing tests**

In `src/hooks/useFeedbacks.test.tsx`, change the existing `import { describe, expect, it } from 'vitest'` line to also import `vi`:

```ts
import { describe, expect, it, vi } from 'vitest'
```

Append to `src/hooks/useFeedbacks.test.tsx`:

```ts
describe('useUpdateFeedbackAssigneesMutation', () => {
  it('unassigns removed developers before assigning new ones, then invalidates the feedback query', async () => {
    const calls: string[] = []
    server.use(
      http.delete(`${api.defaults.baseURL}/feedbacks/f1/assignees/dev-old`, () => {
        calls.push('unassign:dev-old')
        return HttpResponse.json({ success: true })
      }),
      http.post(`${api.defaults.baseURL}/feedbacks/f1/assignees`, async ({ request }) => {
        const body = (await request.json()) as { developerId: string }
        calls.push(`assign:${body.developerId}`)
        return HttpResponse.json({ success: true }, { status: 201 })
      }),
    )
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    function Wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    }

    const { result } = renderHook(() => useUpdateFeedbackAssigneesMutation('f1'), {
      wrapper: Wrapper,
    })

    result.current.mutate({ toAdd: ['dev-new'], toRemove: ['dev-old'] })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(calls).toEqual(['unassign:dev-old', 'assign:dev-new'])
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['feedbacks', 'f1'] })
  })

  it('still invalidates the feedback query when a call fails partway through', async () => {
    server.use(
      http.delete(`${api.defaults.baseURL}/feedbacks/f1/assignees/dev-old`, () =>
        HttpResponse.json(
          {
            statusCode: 403,
            error: 'Forbidden',
            message: 'Bạn không có quyền thực hiện thao tác này.',
          },
          { status: 403 },
        ),
      ),
    )
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    function Wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    }

    const { result } = renderHook(() => useUpdateFeedbackAssigneesMutation('f1'), {
      wrapper: Wrapper,
    })

    result.current.mutate({ toAdd: [], toRemove: ['dev-old'] })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['feedbacks', 'f1'] })
  })
})
```

Also add `useUpdateFeedbackAssigneesMutation` to the existing `import { useCreateFeedbackMutation } from './useFeedbacks'` line, making it:

```ts
import { useCreateFeedbackMutation, useUpdateFeedbackAssigneesMutation } from './useFeedbacks'
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm exec vitest run src/hooks/useFeedbacks.test.tsx`
Expected: FAIL — `useUpdateFeedbackAssigneesMutation is not exported`.

- [ ] **Step 3: Implement**

In `src/hooks/useFeedbacks.ts`, add this export at the end of the file:

```ts
export interface UpdateFeedbackAssigneesInput {
  toAdd: string[]
  toRemove: string[]
}

export function useUpdateFeedbackAssigneesMutation(feedbackId: string) {
  const queryClient = useQueryClient()

  return useMutation<void, ApiErrorBody, UpdateFeedbackAssigneesInput>({
    mutationFn: async ({ toAdd, toRemove }) => {
      for (const developerId of toRemove) {
        await feedbackService.unassignDeveloper(feedbackId, developerId)
      }
      for (const developerId of toAdd) {
        await feedbackService.assignDeveloper(feedbackId, developerId)
      }
    },
    onSettled: () => {
      // Refetch regardless of success/failure so the UI always reflects
      // true server state, even after a partial failure (some calls landed,
      // one didn't) — the caller's diff-on-retry logic depends on this.
      queryClient.invalidateQueries({ queryKey: ['feedbacks', feedbackId] })
    },
  })
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm exec vitest run src/hooks/useFeedbacks.test.tsx`
Expected: PASS (all tests in the file, including the pre-existing `useCreateFeedbackMutation` ones).

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useFeedbacks.ts src/hooks/useFeedbacks.test.tsx
git commit -m "feat: add useUpdateFeedbackAssigneesMutation"
```

---

### Task 5: `useUsers.ts` — `useUsersLookupQuery`

**Files:**
- Modify: `src/hooks/useUsers.ts`
- Create: `src/hooks/useUsers.test.tsx`

**Interfaces:**
- Consumes: `userService.lookup` from Task 3.
- Produces: `useUsersLookupQuery(ids: string[])` — a `useQuery<UserLookup[], ApiErrorBody>`, `enabled: false` when `ids` is empty — consumed by Task 6's component.

- [ ] **Step 1: Write the failing tests**

Create `src/hooks/useUsers.test.tsx`:

```tsx
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { useUsersLookupQuery } from './useUsers'

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('useUsersLookupQuery', () => {
  it('fetches resolved users for the given ids, sorted for a stable cache key', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, ({ request }) => {
        const url = new URL(request.url)
        expect(url.searchParams.get('ids')).toBe('dev-1,dev-2')
        return HttpResponse.json([
          { id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null },
          { id: 'dev-2', name: 'Dev Two', role: 'developer', avatarUrl: null },
        ])
      }),
    )

    const { result } = renderHook(() => useUsersLookupQuery(['dev-2', 'dev-1']), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([
      { id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null },
      { id: 'dev-2', name: 'Dev Two', role: 'developer', avatarUrl: null },
    ])
  })

  it('does not fire a request when given an empty id list', () => {
    // Deliberately no handler registered for /users/lookup — onUnhandledRequest:
    // 'error' (src/test/setup.ts) would fail this test if a request went out.
    const { result } = renderHook(() => useUsersLookupQuery([]), { wrapper: createWrapper() })

    expect(result.current.fetchStatus).toBe('idle')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm exec vitest run src/hooks/useUsers.test.tsx`
Expected: FAIL — `useUsersLookupQuery is not exported`.

- [ ] **Step 3: Implement**

Replace the full contents of `src/hooks/useUsers.ts` with:

```ts
import { useQuery } from '@tanstack/react-query'
import { userService } from '@/services/user.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { User, UserLookup } from '@/types/user'

export function useUsersQuery() {
  return useQuery<User[], ApiErrorBody>({
    queryKey: ['users'],
    queryFn: userService.list,
  })
}

export function useUsersLookupQuery(ids: string[]) {
  const sortedIds = [...ids].sort()
  return useQuery<UserLookup[], ApiErrorBody>({
    queryKey: ['users', 'lookup', sortedIds],
    queryFn: () => userService.lookup(sortedIds),
    enabled: sortedIds.length > 0,
  })
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm exec vitest run src/hooks/useUsers.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useUsers.ts src/hooks/useUsers.test.tsx
git commit -m "feat: add useUsersLookupQuery for any-role name resolution"
```

---

### Task 6: `AssigneeSection` component

**Files:**
- Create: `src/pages/feedback-detail/assignee-section.tsx`
- Create: `src/pages/feedback-detail/assignee-section.test.tsx`

**Interfaces:**
- Consumes: `useUsersLookupQuery`, `useUsersQuery` (Task 5, plus the pre-existing `useUsersQuery`); `useUpdateFeedbackAssigneesMutation` (Task 4); `FeedbackAssignee` (Task 1); `Card`/`CardContent` (`@/components/ui/card`), `Button` (`@/components/ui/button`), `Badge` (`@/components/ui/badge`), `Checkbox` (`@/components/ui/checkbox`), `Label` (`@/components/ui/label`).
- Produces: `AssigneeSection` component with props `{ feedbackId: string; assignees: FeedbackAssignee[]; canManage: boolean }` — consumed by Task 7.

- [ ] **Step 1: Write the failing tests**

Create `src/pages/feedback-detail/assignee-section.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { AssigneeSection } from './assignee-section'
import type { FeedbackAssignee } from '@/types/feedback'

const ASSIGNEES: FeedbackAssignee[] = [
  { feedbackId: 'feedback-1', developerId: 'dev-1', createdAt: '2026-01-01T00:00:00.000Z' },
]

const LOOKUP_RESULT = [{ id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null }]

const ACTIVE_DEVELOPERS = [
  {
    id: 'dev-1',
    username: 'dev1',
    email: 'dev1@example.com',
    name: 'Dev One',
    role: 'developer',
    accountStatus: 'active',
    avatarUrl: null,
    mustChangePassword: false,
    createdAt: '',
  },
  {
    id: 'dev-2',
    username: 'dev2',
    email: 'dev2@example.com',
    name: 'Dev Two',
    role: 'developer',
    accountStatus: 'active',
    avatarUrl: null,
    mustChangePassword: false,
    createdAt: '',
  },
]

function renderSection(props: { assignees?: FeedbackAssignee[]; canManage?: boolean } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <AssigneeSection
        feedbackId="feedback-1"
        assignees={props.assignees ?? ASSIGNEES}
        canManage={props.canManage ?? true}
      />
    </QueryClientProvider>,
  )
}

describe('AssigneeSection', () => {
  it('shows resolved assignee names in view mode', async () => {
    server.use(http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)))
    renderSection()

    expect(await screen.findByText('Dev One')).toBeInTheDocument()
  })

  it('shows an empty-state message and skips the lookup request when there are no assignees', async () => {
    // No /users/lookup handler registered — onUnhandledRequest: 'error' in
    // src/test/setup.ts fails the test if the component fires a request anyway.
    renderSection({ assignees: [] })

    expect(await screen.findByText('Chưa gán ai.')).toBeInTheDocument()
  })

  it('only shows the edit control when canManage is true', async () => {
    server.use(http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)))
    renderSection({ canManage: false })

    await screen.findByText('Dev One')
    expect(screen.queryByRole('button', { name: 'Sửa người phụ trách' })).not.toBeInTheDocument()
  })

  it('lets a manager toggle developers and save, sending the right assign/unassign calls', async () => {
    const calls: string[] = []
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)),
      http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(ACTIVE_DEVELOPERS)),
      http.delete(`${api.defaults.baseURL}/feedbacks/feedback-1/assignees/dev-1`, () => {
        calls.push('unassign:dev-1')
        return HttpResponse.json({ success: true })
      }),
      http.post(`${api.defaults.baseURL}/feedbacks/feedback-1/assignees`, async ({ request }) => {
        const body = (await request.json()) as { developerId: string }
        calls.push(`assign:${body.developerId}`)
        return HttpResponse.json({ success: true }, { status: 201 })
      }),
    )
    const user = userEvent.setup()
    renderSection()
    await screen.findByText('Dev One')

    await user.click(screen.getByRole('button', { name: 'Sửa người phụ trách' }))
    await user.click(await screen.findByLabelText('Dev One'))
    await user.click(screen.getByLabelText('Dev Two'))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument(),
    )
    expect(calls).toEqual(['unassign:dev-1', 'assign:dev-2'])
  })

  it('shows an inline error and stays in edit mode when a save call fails', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)),
      http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(ACTIVE_DEVELOPERS)),
      http.delete(`${api.defaults.baseURL}/feedbacks/feedback-1/assignees/dev-1`, () =>
        HttpResponse.json(
          {
            statusCode: 403,
            error: 'Forbidden',
            message: 'Bạn không có quyền thực hiện thao tác này.',
          },
          { status: 403 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderSection()
    await screen.findByText('Dev One')

    await user.click(screen.getByRole('button', { name: 'Sửa người phụ trách' }))
    await user.click(await screen.findByLabelText('Dev One'))
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    expect(
      await screen.findByText('Bạn không có quyền thực hiện thao tác này.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument()
  })

  it('discards changes and calls no API when cancel is clicked', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () => HttpResponse.json(LOOKUP_RESULT)),
      http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(ACTIVE_DEVELOPERS)),
      // Deliberately no POST/DELETE assignee handlers — a request would fail
      // this test via onUnhandledRequest: 'error'.
    )
    const user = userEvent.setup()
    renderSection()
    await screen.findByText('Dev One')

    await user.click(screen.getByRole('button', { name: 'Sửa người phụ trách' }))
    await user.click(await screen.findByLabelText('Dev Two'))
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))

    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument()
    expect(await screen.findByText('Dev One')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm exec vitest run src/pages/feedback-detail/assignee-section.test.tsx`
Expected: FAIL — cannot find module `./assignee-section`.

- [ ] **Step 3: Implement**

Create `src/pages/feedback-detail/assignee-section.tsx`:

```tsx
import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useUpdateFeedbackAssigneesMutation } from '@/hooks/useFeedbacks'
import { useUsersLookupQuery, useUsersQuery } from '@/hooks/useUsers'
import type { FeedbackAssignee } from '@/types/feedback'

interface AssigneeSectionProps {
  feedbackId: string
  assignees: FeedbackAssignee[]
  canManage: boolean
}

export function AssigneeSection({ feedbackId, assignees, canManage }: AssigneeSectionProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [saveError, setSaveError] = useState<string | undefined>(undefined)

  const assigneeIds = assignees.map((assignee) => assignee.developerId)
  const lookupQuery = useUsersLookupQuery(assigneeIds)
  const usersQuery = useUsersQuery()
  const updateAssigneesMutation = useUpdateFeedbackAssigneesMutation(feedbackId)

  const developers = (usersQuery.data ?? []).filter(
    (user) => user.role === 'developer' && user.accountStatus === 'active',
  )

  const onStartEditing = () => {
    setSelectedIds(assigneeIds)
    setSaveError(undefined)
    setIsEditing(true)
  }

  const onCancel = () => {
    setIsEditing(false)
    setSaveError(undefined)
  }

  const onSave = () => {
    const toAdd = selectedIds.filter((id) => !assigneeIds.includes(id))
    const toRemove = assigneeIds.filter((id) => !selectedIds.includes(id))
    setSaveError(undefined)
    updateAssigneesMutation.mutate(
      { toAdd, toRemove },
      {
        onSuccess: () => setIsEditing(false),
        onError: (error) => setSaveError(error.message.join(' ')),
      },
    )
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">Người phụ trách</span>
          {!isEditing && canManage && (
            <Button variant="outline" size="sm" onClick={onStartEditing}>
              Sửa người phụ trách
            </Button>
          )}
        </div>

        {!isEditing ? (
          <div className="flex flex-wrap gap-2">
            {assigneeIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa gán ai.</p>
            ) : lookupQuery.isPending ? (
              <p className="text-sm text-muted-foreground">Đang tải...</p>
            ) : lookupQuery.isError ? (
              <p className="text-sm text-muted-foreground">Không tải được danh sách.</p>
            ) : (
              lookupQuery.data?.map((user) => (
                <Badge key={user.id} variant="secondary">
                  {user.name}
                </Badge>
              ))
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              {developers.length === 0 && (
                <p className="text-sm text-muted-foreground">Không có developer nào.</p>
              )}
              {developers.map((developer) => (
                <div key={developer.id} className="flex items-center gap-2">
                  <Checkbox
                    id={`detail-assignee-${developer.id}`}
                    checked={selectedIds.includes(developer.id)}
                    onCheckedChange={(checked) =>
                      setSelectedIds((current) =>
                        checked
                          ? [...current, developer.id]
                          : current.filter((id) => id !== developer.id),
                      )
                    }
                  />
                  <Label htmlFor={`detail-assignee-${developer.id}`}>{developer.name}</Label>
                </div>
              ))}
            </div>

            {saveError && <p className="text-sm text-destructive">{saveError}</p>}

            <div className="flex gap-2">
              <Button type="button" onClick={onSave} disabled={updateAssigneesMutation.isPending}>
                {updateAssigneesMutation.isPending ? 'Đang lưu...' : 'Lưu'}
              </Button>
              <Button type="button" variant="outline" onClick={onCancel}>
                Huỷ
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm exec vitest run src/pages/feedback-detail/assignee-section.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/pages/feedback-detail/assignee-section.tsx src/pages/feedback-detail/assignee-section.test.tsx
git commit -m "feat: add AssigneeSection component"
```

---

### Task 7: Wire `AssigneeSection` into `FeedbackDetailPage`

**Files:**
- Modify: `src/pages/feedback-detail/index.tsx`
- Modify: `src/pages/feedback-detail/index.test.tsx`

**Interfaces:**
- Consumes: `AssigneeSection` from Task 6; `feedback.assignees` from Task 1; existing `role` variable already computed in `index.tsx` from `meQuery.data?.role`.
- Produces: the fully wired page — nothing else depends on this task.

- [ ] **Step 1: Update the existing test fixture and add new fixture-level assertions (failing first)**

In `src/pages/feedback-detail/index.test.tsx`, update the `FEEDBACK` constant to include the new field:

```ts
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
  assignees: [],
}
```

Then append these two new tests at the end of the `describe('FeedbackDetailPage', ...)` block, before its closing `})`:

```ts
  it('renders the assignee section with resolved names and a Reviewer-only edit control', async () => {
    mockReferenceData({
      ...FEEDBACK,
      assignees: [{ feedbackId: 'feedback-1', developerId: 'dev-1', createdAt: '' }],
    })
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, () =>
        HttpResponse.json([{ id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null }]),
      ),
    )
    renderPage()

    expect(await screen.findByText('Dev One')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sửa người phụ trách' })).toBeInTheDocument()
  })

  it('hides the assignee edit control for a developer', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-1', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData({ ...FEEDBACK, assignees: [] })
    renderPage()

    await screen.findByText('Original title')
    expect(screen.getByText('Chưa gán ai.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sửa người phụ trách' })).not.toBeInTheDocument()
  })
```

- [ ] **Step 2: Run to verify the new tests fail (and existing ones still pass or fail predictably)**

Run: `pnpm exec vitest run src/pages/feedback-detail/index.test.tsx`
Expected: the two new tests FAIL (no "Dev One" text / no "Sửa người phụ trách" button rendered yet — `AssigneeSection` isn't wired in). Pre-existing tests should still PASS since `assignees: []` doesn't change any other assertion.

- [ ] **Step 3: Wire the component in**

In `src/pages/feedback-detail/index.tsx`, add the import alongside the other page-local import:

```ts
import { AssigneeSection } from './assignee-section'
```

Then, in the JSX returned at the bottom of the component, add `<AssigneeSection />` after the closing `</Card>` of the main feedback card, so the return block becomes:

```tsx
  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="outline" className="w-fit">
        <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
      </Button>

      <Card>
        {/* ...unchanged main card content... */}
      </Card>

      <AssigneeSection
        feedbackId={feedbackId}
        assignees={feedback.assignees}
        canManage={role === 'reviewer'}
      />
    </div>
  )
```

(Only the addition after `</Card>` and the new import are new — everything inside the existing `<Card>` stays exactly as it is today.)

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm exec vitest run src/pages/feedback-detail/index.test.tsx`
Expected: PASS (all tests in the file, including the two new ones and every pre-existing one).

- [ ] **Step 5: Full verification**

Run: `pnpm exec vitest run`
Expected: all test files pass (should be 13 files now: 12 pre-existing + `src/hooks/useUsers.test.tsx` new from Task 5; `assignee-section.test.tsx` also new from Task 6).

Run: `pnpm build`
Expected: clean build, no type errors.

Run: `pnpm lint`
Expected: same 0 errors / 3 pre-existing warnings baseline as documented in `docs/PROGRESS.md` (no new warnings introduced).

- [ ] **Step 6: Commit**

```bash
git add src/pages/feedback-detail/index.tsx src/pages/feedback-detail/index.test.tsx
git commit -m "feat: wire AssigneeSection into FeedbackDetailPage"
```

---

### Task 8: Manual verification against the local backend

**Files:** none (verification only, no code changes).

**Interfaces:** none — this task exercises the full stack built in Tasks 1-7 against the real backend.

- [ ] **Step 1: Confirm the backend has the required uncommitted fix**

The `GET /users/lookup` endpoint this feature depends on was added directly to `E:/github/project-feedback/backend` in an earlier session and is **uncommitted there**. Before manual verification:

Run: `cd E:/github/project-feedback/backend && git status --short`
Expected: shows modified files under `src/modules/users/`. If this shows nothing, the backend changes were lost or reverted — stop and flag this to the user rather than re-implementing blind; the endpoint's exact shape is documented in `docs/backend-followups.md` item 8 in the frontend repo.

Run: `cd E:/github/project-feedback/backend && npx jest 2>&1 | tail -10`
Expected: all test suites pass (247 tests as of the last check).

- [ ] **Step 2: Start both servers**

Run backend: `cd E:/github/project-feedback/backend && pnpm start:dev` (or confirm it's already running on `localhost:3000` — check with `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/auth/me`, expect `401`, not a connection error).

Run frontend: `cd E:/github/project-feedback/front && pnpm dev`

- [ ] **Step 3: Manual walkthrough as Reviewer (`HV0035` / `Hivelab123@`)**

1. Log in, open any existing feedback's detail page.
2. Confirm the "Người phụ trách" section renders below the main card, showing either "Chưa gán ai." or real developer names (not raw UUIDs, not "—").
3. Click "Sửa người phụ trách" — confirm a checkbox list of active developers appears, pre-checked to match current assignees.
4. Toggle one developer on and one off (if there's an existing assignee to toggle off; otherwise just toggle one on), click "Lưu".
5. Confirm the section exits edit mode and the displayed names reflect the change.
6. Refresh the page (F5) — confirm the change persisted (proves the round-trip through the real `POST`/`DELETE` endpoints and the `GET /feedbacks/{id}` response's `assignees` field).
7. **Undo the change** (re-toggle back to the original assignee set and Save) — this modifies real dev-DB data with no delete-all API, so leave it as you found it.

- [ ] **Step 4: Manual walkthrough as Developer (`plan-verify-dev` / `NewTestPass123`)**

1. Log in, open a feedback this developer can view.
2. Confirm the "Người phụ trách" section shows resolved names (not "—") — this is the specific gap item 8 fixed; if names show as "—" here, `GET /users/lookup` isn't being hit correctly, stop and debug rather than proceeding.
3. Confirm there is **no** "Sửa người phụ trách" button for this role.

- [ ] **Step 5: Report**

No commit for this task (verification only). Update `docs/PROGRESS.md`'s "Features shipped" list to add this feature as a new entry, following the existing format for the other shipped features, then commit that doc update alone:

```bash
git add docs/PROGRESS.md
git commit -m "docs: log feedback assignee management (Phase 2a) as shipped"
```
