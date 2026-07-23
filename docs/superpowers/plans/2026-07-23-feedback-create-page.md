# Feedback Create Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `/feedbacks/new` so a Reviewer can create a feedback, choosing an existing issue or creating a new one (which may itself need a new repository), with title/description/priority/assignees — matching `docs/superpowers/specs/2026-07-23-feedback-create-page-design.md`.

**Architecture:** Backend has three separate creation endpoints (`POST /repositories`, `POST /issues`, `POST /feedbacks`, all Reviewer-only) with no atomic multi-create endpoint. The FE models the three-level choice as a discriminated union (`CreateFeedbackFlowInput` in `src/hooks/useFeedbacks.ts`) so TypeScript rules out impossible states (e.g. "new issue" with no repository info), and a single React Query mutation (`useCreateFeedbackMutation`) sequences the up-to-3 API calls. The form (`react-hook-form` + `zod`, matching existing `login-form-schema.ts`-style co-located schemas) uses `Controller` to wire Radix `Select`/`RadioGroup`/`Checkbox` fields — the first time this codebase pairs react-hook-form with those components (prior forms only used plain `Input`/`Textarea`).

**Tech Stack:** react-hook-form, zod, @hookform/resolvers, @tanstack/react-query, radix-ui (Select/RadioGroup/Checkbox via shadcn wrappers), react-router-dom, Vitest/RTL/MSW for tests.

## Global Constraints

- Follow the approved spec verbatim: `docs/superpowers/specs/2026-07-23-feedback-create-page-design.md`. Out of scope: editing/deleting repositories or issues, a dedicated repository/issue management page, real GitLab URL validation.
- `POST /repositories`, `POST /issues`, `POST /feedbacks` are Reviewer-only on the backend (verified: Developer gets `403 Forbidden`). FE adds its own gating for UX (hide the "+ Tạo feedback" button for non-Reviewer, redirect away from `/feedbacks/new`) — this is a UX nicety, not a security boundary; do not skip the backend's own enforcement reasoning by assuming FE gating is suficient security.
- Real, verified response shapes (via curl against the local backend) — use these exact types, do not guess:
  - `Repository`: `{ id, name, gitlabProjectUrl: string | null, description: string | null, createdAt, updatedAt }`. Optional fields become `null` in the response when omitted at creation (verified).
  - `Issue`: `{ id, repoId, issueUrl: string | null, issueTitle, issueIid: string | null, issueCreatedAt: string | null, issueStatus: string | null, createdAt, updatedAt }`. `src/types/issue.ts` currently declares `issueUrl`/`issueIid`/`issueStatus` as non-nullable `string` — **this is wrong and must be corrected** (verified: all three become `null` when omitted at creation).
  - `Feedback`: unchanged from the existing `src/types/feedback.ts`.
  - `POST` validation errors return the same `ApiErrorBody` shape (`{ message: string[], error, statusCode }`) already handled by `src/lib/axios.ts` — no new error-handling code needed.
- Package manager pnpm. Tests: co-located `*.test.ts(x)`, using `@/test/msw/server` to mock endpoints. `onUnhandledRequest: 'error'` is set globally in `src/test/setup.ts` — any test whose component calls an endpoint with no matching handler (default or `server.use()`) will fail loudly; this is intentional, not a bug to work around.
- **Zod schema style:** use chained `.refine((values) => ..., { message, path })` for conditional cross-field validation, matching the existing pattern in `src/pages/force-password-change/change-password-form-schema.ts` — do not introduce `.superRefine()`/`ctx.addIssue`, which isn't used elsewhere in this codebase.
- **React Router route ranking:** React Router v6+ (this repo uses v7.18.1) scores routes by specificity — a static segment (`feedbacks/new`) always outranks a dynamic one (`feedbacks/:feedbackId`) regardless of declaration order in the route array. Still declare `feedbacks/new` before `feedbacks/:feedbackId` for readability, but this is not required for correct matching.
- Repo has git. Work in an isolated worktree/branch; each task ends with its own commit (stage only the files that task created/modified, never a blanket `git add -A`).
- Real accounts for manual verification: `HV0035` / `Hivelab123@` (reviewer, do not change this password) and `plan-verify-dev` / `NewTestPass123` (developer).

---

### Task 1: Repository/Issue/Feedback/User types and service functions

**Files:**
- Create: `src/types/repository.ts`
- Modify: `src/types/issue.ts` (fix nullability, add `CreateIssuePayload`)
- Modify: `src/types/feedback.ts` (add `CreateFeedbackPayload`)
- Create: `src/types/user.ts`
- Create: `src/services/repository.service.ts`
- Create: `src/services/repository.service.test.ts`
- Modify: `src/services/issue.service.ts` (add `create`)
- Modify: `src/services/feedback.service.ts` (add `create`)
- Modify: `src/services/feedback.service.test.ts` (add tests for the two new `create` functions)
- Create: `src/services/user.service.ts`
- Create: `src/services/user.service.test.ts`

**Interfaces:**
- Consumes: `api` from `src/lib/axios.ts`; `UserRole`/`AccountStatus` from `src/types/auth.ts` (reuse, don't redefine).
- Produces: `Repository`, `CreateRepositoryPayload` (`src/types/repository.ts`); corrected `Issue`, `CreateIssuePayload` (`src/types/issue.ts`); `CreateFeedbackPayload` (`src/types/feedback.ts`); `User` (`src/types/user.ts`); `repositoryService.list()`, `repositoryService.create()`; `issueService.create()`; `feedbackService.create()`; `userService.list()` — all consumed by Task 2's hooks.

- [ ] **Step 1: Create the Repository type**

Create `src/types/repository.ts`:

```ts
export interface Repository {
  id: string
  name: string
  gitlabProjectUrl: string | null
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateRepositoryPayload {
  name: string
  gitlabProjectUrl?: string
  description?: string
}
```

- [ ] **Step 2: Fix the Issue type and add CreateIssuePayload**

Replace the full contents of `src/types/issue.ts` with:

```ts
export interface Issue {
  id: string
  repoId: string
  issueUrl: string | null
  issueTitle: string
  issueIid: string | null
  issueCreatedAt: string | null
  issueStatus: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateIssuePayload {
  repoId: string
  issueTitle: string
  issueUrl?: string
  issueIid?: string
}
```

- [ ] **Step 3: Add CreateFeedbackPayload to the Feedback type**

In `src/types/feedback.ts`, add this export (keep everything else in the file as-is):

```ts
export interface CreateFeedbackPayload {
  issueId: string
  title: string
  description?: string
  priority?: FeedbackPriority
  assigneeIds?: string[]
}
```

- [ ] **Step 4: Create the User type**

Create `src/types/user.ts`:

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
```

- [ ] **Step 5: Create the repository service**

Create `src/services/repository.service.ts`:

```ts
import { api } from '@/lib/axios'
import type { CreateRepositoryPayload, Repository } from '@/types/repository'

export const repositoryService = {
  async list(): Promise<Repository[]> {
    const { data } = await api.get<Repository[]>('/repositories')
    return data
  },

  async create(payload: CreateRepositoryPayload): Promise<Repository> {
    const { data } = await api.post<Repository>('/repositories', payload)
    return data
  },
}
```

- [ ] **Step 6: Write the failing test for the repository service**

Create `src/services/repository.service.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { repositoryService } from './repository.service'

const REPOSITORY = {
  id: 'repo-1',
  name: 'test-repo',
  gitlabProjectUrl: null,
  description: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('repositoryService.list', () => {
  it('fetches the full repository list', async () => {
    server.use(http.get(`${api.defaults.baseURL}/repositories`, () => HttpResponse.json([REPOSITORY])))

    const repositories = await repositoryService.list()

    expect(repositories).toEqual([REPOSITORY])
  })
})

describe('repositoryService.create', () => {
  it('posts the payload and returns the created repository', async () => {
    server.use(
      http.post(`${api.defaults.baseURL}/repositories`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ name: 'test-repo' })
        return HttpResponse.json(REPOSITORY, { status: 201 })
      }),
    )

    const repository = await repositoryService.create({ name: 'test-repo' })

    expect(repository).toEqual(REPOSITORY)
  })
})
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `pnpm test src/services/repository.service.test.ts`
Expected: `Test Files 1 passed (1)`, `Tests 2 passed (2)`, exit code 0.

- [ ] **Step 8: Add `create` to the issue service**

Replace the full contents of `src/services/issue.service.ts` with:

```ts
import { api } from '@/lib/axios'
import type { CreateIssuePayload, Issue } from '@/types/issue'

export const issueService = {
  async list(): Promise<Issue[]> {
    const { data } = await api.get<Issue[]>('/issues')
    return data
  },

  async create(payload: CreateIssuePayload): Promise<Issue> {
    const { data } = await api.post<Issue>('/issues', payload)
    return data
  },
}
```

- [ ] **Step 9: Add `create` to the feedback service**

Replace the full contents of `src/services/feedback.service.ts` with:

```ts
import { api } from '@/lib/axios'
import type { CreateFeedbackPayload, Feedback, FeedbackListParams } from '@/types/feedback'

export const feedbackService = {
  async list(params: FeedbackListParams): Promise<Feedback[]> {
    const { data } = await api.get<Feedback[]>('/feedbacks', { params })
    return data
  },

  async create(payload: CreateFeedbackPayload): Promise<Feedback> {
    const { data } = await api.post<Feedback>('/feedbacks', payload)
    return data
  },
}
```

- [ ] **Step 10: Add tests for the two new `create` functions**

In `src/services/feedback.service.test.ts`, add two new `describe` blocks (keep the existing `feedbackService.list` and `issueService.list` blocks exactly as they are):

```ts
describe('feedbackService.create', () => {
  it('posts the payload and returns the created feedback', async () => {
    const created = {
      id: 'f1',
      issueId: 'issue-1',
      reviewerId: 'r1',
      title: 'New feedback',
      description: '',
      status: 'open',
      priority: 'medium',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      closedAt: null,
    }
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ issueId: 'issue-1', title: 'New feedback', priority: 'medium' })
        return HttpResponse.json(created, { status: 201 })
      }),
    )

    const feedback = await feedbackService.create({
      issueId: 'issue-1',
      title: 'New feedback',
      priority: 'medium',
    })

    expect(feedback).toEqual(created)
  })
})

describe('issueService.create', () => {
  it('posts the payload and returns the created issue', async () => {
    const created = {
      id: 'issue-1',
      repoId: 'repo-1',
      issueUrl: null,
      issueTitle: 'New issue',
      issueIid: null,
      issueCreatedAt: null,
      issueStatus: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    server.use(
      http.post(`${api.defaults.baseURL}/issues`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ repoId: 'repo-1', issueTitle: 'New issue' })
        return HttpResponse.json(created, { status: 201 })
      }),
    )

    const issue = await issueService.create({ repoId: 'repo-1', issueTitle: 'New issue' })

    expect(issue).toEqual(created)
  })
})
```

This file already imports `issueService` (check the top of the file — it's used by the existing `issueService.list` block); add the same import for anything else you need if not already present.

- [ ] **Step 11: Create the user service**

Create `src/services/user.service.ts`:

```ts
import { api } from '@/lib/axios'
import type { User } from '@/types/user'

export const userService = {
  async list(): Promise<User[]> {
    const { data } = await api.get<User[]>('/users')
    return data
  },
}
```

- [ ] **Step 12: Write the failing test for the user service**

Create `src/services/user.service.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { userService } from './user.service'

const USER = {
  id: 'u1',
  username: 'dev1',
  email: 'dev1@example.com',
  name: 'Dev One',
  role: 'developer',
  accountStatus: 'active',
  avatarUrl: null,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
}

describe('userService.list', () => {
  it('fetches the full user list', async () => {
    server.use(http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json([USER])))

    const users = await userService.list()

    expect(users).toEqual([USER])
  })
})
```

- [ ] **Step 13: Run the full unit/component suite and type-check**

Run: `pnpm test`
Expected: all pass, exit code 0. (Baseline before this task: 7 files / 18 tests. This task adds 2 new files with 2+1 tests, plus 2 new `describe` blocks — 1 test each — in the existing `feedback.service.test.ts`. Confirm the real count from the output rather than assuming arithmetic here.)

Run: `pnpm build`
Expected: exits 0.

- [ ] **Step 14: Commit**

```bash
git add src/types/repository.ts src/types/issue.ts src/types/feedback.ts src/types/user.ts src/services/repository.service.ts src/services/repository.service.test.ts src/services/issue.service.ts src/services/feedback.service.ts src/services/feedback.service.test.ts src/services/user.service.ts src/services/user.service.test.ts
git commit -m "feat: add Repository/User types, fix Issue nullability, add create() to services"
```

---

### Task 2: `useCreateFeedbackMutation` orchestration hook + repository/user query hooks

**Files:**
- Create: `src/hooks/useRepositories.ts`
- Create: `src/hooks/useUsers.ts`
- Modify: `src/hooks/useFeedbacks.ts` (add the discriminated-union input types and `useCreateFeedbackMutation`)
- Create: `src/hooks/useFeedbacks.test.tsx` (new — the existing hook file had no tests of its own before; this task's mutation is complex enough to need one)

**Interfaces:**
- Consumes: `repositoryService`, `issueService`, `feedbackService` (Task 1); `ApiErrorBody` from `src/lib/axios.ts`.
- Produces: `useRepositoriesQuery()`; `useUsersQuery()`; `RepositoryInput`, `IssueInput`, `CreateFeedbackFlowInput` types and `useCreateFeedbackMutation()` — all consumed by Task 3's `FeedbackCreatePage`.

- [ ] **Step 1: Create the repositories query hook**

Create `src/hooks/useRepositories.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { repositoryService } from '@/services/repository.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { Repository } from '@/types/repository'

export function useRepositoriesQuery() {
  return useQuery<Repository[], ApiErrorBody>({
    queryKey: ['repositories'],
    queryFn: repositoryService.list,
  })
}
```

- [ ] **Step 2: Create the users query hook**

Create `src/hooks/useUsers.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { userService } from '@/services/user.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { User } from '@/types/user'

export function useUsersQuery() {
  return useQuery<User[], ApiErrorBody>({
    queryKey: ['users'],
    queryFn: userService.list,
  })
}
```

- [ ] **Step 3: Write the failing test for `useCreateFeedbackMutation`**

Create `src/hooks/useFeedbacks.test.tsx`:

```tsx
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { useCreateFeedbackMutation } from './useFeedbacks'

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('useCreateFeedbackMutation', () => {
  it('creates a repository, then an issue under it, then the feedback, in that order', async () => {
    const calls: string[] = []
    server.use(
      http.post(`${api.defaults.baseURL}/repositories`, async ({ request }) => {
        calls.push('repositories')
        const body = (await request.json()) as { name: string }
        return HttpResponse.json(
          {
            id: 'repo-1',
            name: body.name,
            gitlabProjectUrl: null,
            description: null,
            createdAt: '',
            updatedAt: '',
          },
          { status: 201 },
        )
      }),
      http.post(`${api.defaults.baseURL}/issues`, async ({ request }) => {
        calls.push('issues')
        const body = (await request.json()) as { repoId: string; issueTitle: string }
        expect(body.repoId).toBe('repo-1')
        return HttpResponse.json(
          {
            id: 'issue-1',
            repoId: body.repoId,
            issueUrl: null,
            issueTitle: body.issueTitle,
            issueIid: null,
            issueCreatedAt: null,
            issueStatus: null,
            createdAt: '',
            updatedAt: '',
          },
          { status: 201 },
        )
      }),
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        calls.push('feedbacks')
        const body = (await request.json()) as { issueId: string }
        expect(body.issueId).toBe('issue-1')
        return HttpResponse.json(
          {
            id: 'feedback-1',
            issueId: body.issueId,
            reviewerId: 'r1',
            title: 'T',
            description: '',
            status: 'open',
            priority: 'medium',
            createdAt: '',
            updatedAt: '',
            closedAt: null,
          },
          { status: 201 },
        )
      }),
    )

    const { result } = renderHook(() => useCreateFeedbackMutation(), { wrapper: createWrapper() })

    result.current.mutate({
      issue: {
        mode: 'new',
        issueTitle: 'New issue',
        repository: { mode: 'new', name: 'New repo' },
      },
      title: 'T',
      priority: 'medium',
      assigneeIds: [],
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(calls).toEqual(['repositories', 'issues', 'feedbacks'])
    expect(result.current.data?.id).toBe('feedback-1')
  })

  it('calls only /feedbacks when the issue already exists, skipping repository/issue creation', async () => {
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        const body = (await request.json()) as { issueId: string }
        expect(body.issueId).toBe('existing-issue-1')
        return HttpResponse.json(
          {
            id: 'feedback-2',
            issueId: body.issueId,
            reviewerId: 'r1',
            title: 'T2',
            description: '',
            status: 'open',
            priority: 'low',
            createdAt: '',
            updatedAt: '',
            closedAt: null,
          },
          { status: 201 },
        )
      }),
    )
    // Deliberately no handlers registered for /repositories or /issues — if the
    // mutation incorrectly called either, onUnhandledRequest: 'error' (set
    // globally in src/test/setup.ts) makes the request throw, failing this test.

    const { result } = renderHook(() => useCreateFeedbackMutation(), { wrapper: createWrapper() })

    result.current.mutate({
      issue: { mode: 'existing', issueId: 'existing-issue-1' },
      title: 'T2',
      priority: 'low',
      assigneeIds: [],
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data?.id).toBe('feedback-2')
  })
})
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `pnpm test src/hooks/useFeedbacks.test.tsx`
Expected: FAIL — `useCreateFeedbackMutation` doesn't exist yet.

- [ ] **Step 5: Add the discriminated-union types and the mutation to `useFeedbacks.ts`**

Replace the full contents of `src/hooks/useFeedbacks.ts` with:

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { feedbackService } from '@/services/feedback.service'
import { issueService } from '@/services/issue.service'
import { repositoryService } from '@/services/repository.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { Feedback, FeedbackListParams, FeedbackPriority } from '@/types/feedback'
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

export type NewRepositoryInput = {
  mode: 'new'
  name: string
  gitlabProjectUrl?: string
  description?: string
}
export type ExistingRepositoryInput = { mode: 'existing'; repositoryId: string }
export type RepositoryInput = NewRepositoryInput | ExistingRepositoryInput

export type NewIssueInput = {
  mode: 'new'
  issueTitle: string
  issueUrl?: string
  issueIid?: string
  repository: RepositoryInput
}
export type ExistingIssueInput = { mode: 'existing'; issueId: string }
export type IssueInput = NewIssueInput | ExistingIssueInput

export interface CreateFeedbackFlowInput {
  issue: IssueInput
  title: string
  description?: string
  priority: FeedbackPriority
  assigneeIds: string[]
}

export function useCreateFeedbackMutation() {
  const queryClient = useQueryClient()

  return useMutation<Feedback, ApiErrorBody, CreateFeedbackFlowInput>({
    mutationFn: async (input) => {
      let issueId: string

      if (input.issue.mode === 'existing') {
        issueId = input.issue.issueId
      } else {
        let repositoryId: string
        if (input.issue.repository.mode === 'existing') {
          repositoryId = input.issue.repository.repositoryId
        } else {
          const repository = await repositoryService.create({
            name: input.issue.repository.name,
            gitlabProjectUrl: input.issue.repository.gitlabProjectUrl,
            description: input.issue.repository.description,
          })
          repositoryId = repository.id
        }

        const issue = await issueService.create({
          repoId: repositoryId,
          issueTitle: input.issue.issueTitle,
          issueUrl: input.issue.issueUrl,
          issueIid: input.issue.issueIid,
        })
        issueId = issue.id
      }

      return feedbackService.create({
        issueId,
        title: input.title,
        description: input.description,
        priority: input.priority,
        assigneeIds: input.assigneeIds,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feedbacks'] })
      queryClient.invalidateQueries({ queryKey: ['issues'] })
      queryClient.invalidateQueries({ queryKey: ['repositories'] })
    },
  })
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `pnpm test src/hooks/useFeedbacks.test.tsx`
Expected: `Test Files 1 passed (1)`, `Tests 2 passed (2)`, exit code 0.

- [ ] **Step 7: Run the full suite and type-check**

Run: `pnpm test` — expect all pass, exit code 0 (confirm the real count from output).
Run: `pnpm build` — expect exit 0. Pay attention here: the discriminated union must actually compile correctly (e.g. TypeScript should narrow `input.issue.repository` correctly only inside the `input.issue.mode === 'new'` branch) — if `tsc` errors on the union narrowing, that's a real type-modeling problem to fix, not something to work around with `as`/`any`.

- [ ] **Step 8: Commit**

```bash
git add src/hooks/useRepositories.ts src/hooks/useUsers.ts src/hooks/useFeedbacks.ts src/hooks/useFeedbacks.test.tsx
git commit -m "feat: add useCreateFeedbackMutation orchestration hook and repository/user query hooks"
```

---

### Task 3: Default `/auth/me` MSW handler + `FeedbackCreatePage`

**Files:**
- Modify: `src/test/msw/handlers.ts` (add a default `/auth/me` handler — currently empty, exactly what it was built for)
- Create: `src/pages/feedback-create/feedback-create-form-schema.ts`
- Create: `src/pages/feedback-create/index.tsx`
- Create: `src/pages/feedback-create/index.test.tsx`

**Interfaces:**
- Consumes: `useMeQuery` (`src/hooks/useAuth.ts`); `useCreateFeedbackMutation`, `useIssuesQuery` (Task 2, `useFeedbacks.ts`); `useRepositoriesQuery` (Task 2); `useUsersQuery` (Task 2); `FEEDBACK_PRIORITY_LABEL` (`src/constants/constant.tsx`); `PATHS.feedbacks` (`src/routes/paths.ts` — `PATHS.feedbackCreate` doesn't exist until Task 4, this page doesn't need it).
- Produces: `FeedbackCreatePage`, imported by Task 4's route registration. `feedbackCreateFormSchema`, `FeedbackCreateFormValues`.

**Why the MSW handler change first:** `useMeQuery()` calls `GET /auth/me`. No test in this codebase has needed to mock that endpoint before (existing pages using it — `AppLayout`, `AuthGate` — aren't unit-tested with MSW). This page's tests need it for every render (reviewer-allowed cases AND the non-reviewer-redirect case), and a future task (Task 4) will too. Add one default handler now (reviewer role) that individual tests can override with `server.use()` for the non-reviewer case — this is exactly the "shared/default mocks added later" `handlers.ts` was designed for back when it was first created empty.

- [ ] **Step 1: Add the default `/auth/me` MSW handler**

Replace the full contents of `src/test/msw/handlers.ts` with:

```ts
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'

export const handlers = [
  http.get(`${api.defaults.baseURL}/auth/me`, () =>
    HttpResponse.json({
      type: 'session',
      sub: 'test-reviewer-id',
      role: 'reviewer',
      iat: 0,
      exp: 9999999999,
    }),
  ),
]
```

(Note: dropped the explicit `HttpHandler[]` type annotation — `msw`'s `http.get(...)` return type already satisfies what `setupServer(...handlers)` in `src/test/msw/server.ts` expects; if `tsc` disagrees, restore `import type { HttpHandler } from 'msw'` and the `: HttpHandler[]` annotation exactly as it was.)

- [ ] **Step 2: Run the full suite to confirm this alone doesn't break anything**

Run: `pnpm test`
Expected: same pass count as before this task (adding a default handler that nothing yet asserts against should be a no-op for existing tests — none of them currently trigger `/auth/me` calls that would have failed before, and this handler doesn't change that).

- [ ] **Step 3: Write the form schema**

Create `src/pages/feedback-create/feedback-create-form-schema.ts`:

```ts
import { z } from 'zod'

export const feedbackCreateFormSchema = z
  .object({
    issueMode: z.enum(['existing', 'new']),
    issueId: z.string().optional(),
    repoMode: z.enum(['existing', 'new']),
    repositoryId: z.string().optional(),
    newRepoName: z.string().optional(),
    newRepoUrl: z.string().optional(),
    newRepoDescription: z.string().optional(),
    newIssueTitle: z.string().optional(),
    newIssueUrl: z.string().optional(),
    newIssueIid: z.string().optional(),
    title: z.string().min(1, 'Vui lòng nhập tiêu đề feedback'),
    description: z.string().optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    assigneeIds: z.array(z.string()),
  })
  .refine((values) => values.issueMode !== 'existing' || !!values.issueId, {
    message: 'Vui lòng chọn issue',
    path: ['issueId'],
  })
  .refine((values) => values.issueMode !== 'new' || !!values.newIssueTitle?.trim(), {
    message: 'Vui lòng nhập tiêu đề issue',
    path: ['newIssueTitle'],
  })
  .refine(
    (values) =>
      values.issueMode !== 'new' || values.repoMode !== 'existing' || !!values.repositoryId,
    { message: 'Vui lòng chọn repository', path: ['repositoryId'] },
  )
  .refine(
    (values) =>
      values.issueMode !== 'new' || values.repoMode !== 'new' || !!values.newRepoName?.trim(),
    { message: 'Vui lòng nhập tên repository', path: ['newRepoName'] },
  )

export type FeedbackCreateFormValues = z.infer<typeof feedbackCreateFormSchema>
```

- [ ] **Step 4: Write the failing tests**

Create `src/pages/feedback-create/index.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { FeedbackCreatePage } from './index'

const ISSUES = [
  {
    id: 'issue-1',
    repoId: 'repo-1',
    issueUrl: null,
    issueTitle: 'Existing issue',
    issueIid: null,
    issueCreatedAt: null,
    issueStatus: null,
    createdAt: '',
    updatedAt: '',
  },
]
const REPOSITORIES = [
  {
    id: 'repo-1',
    name: 'existing-repo',
    gitlabProjectUrl: null,
    description: null,
    createdAt: '',
    updatedAt: '',
  },
]
const USERS = [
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
]

function mockReferenceData() {
  server.use(
    http.get(`${api.defaults.baseURL}/issues`, () => HttpResponse.json(ISSUES)),
    http.get(`${api.defaults.baseURL}/repositories`, () => HttpResponse.json(REPOSITORIES)),
    http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json(USERS)),
  )
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/feedbacks/new']}>
        <Routes>
          <Route path="/feedbacks/new" element={<FeedbackCreatePage />} />
          <Route path="/feedbacks" element={<div>Feedbacks list page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('FeedbackCreatePage', () => {
  it('redirects away when the current user is not a reviewer', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/auth/me`, () =>
        HttpResponse.json({ type: 'session', sub: 'dev-x', role: 'developer', iat: 0, exp: 0 }),
      ),
    )
    mockReferenceData()
    renderPage()

    expect(await screen.findByText('Feedbacks list page')).toBeInTheDocument()
  })

  it('shows validation errors when submitting with the default (existing issue, no selection) state', async () => {
    mockReferenceData()
    const user = userEvent.setup()
    renderPage()
    await screen.findByLabelText('Tiêu đề feedback')

    await user.type(screen.getByLabelText('Tiêu đề feedback'), 'A title')
    await user.click(screen.getByRole('button', { name: 'Tạo feedback' }))

    expect(await screen.findByText('Vui lòng chọn issue')).toBeInTheDocument()
  })

  it('switching to "Issue mới" reveals the repository and new-issue fields', async () => {
    mockReferenceData()
    const user = userEvent.setup()
    renderPage()
    await screen.findByLabelText('Tiêu đề feedback')

    expect(screen.queryByLabelText('Tiêu đề issue')).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Issue mới'))

    expect(screen.getByLabelText('Tiêu đề issue')).toBeInTheDocument()
    expect(screen.getByText('Repository có sẵn')).toBeInTheDocument()
  })

  it('creates a feedback against an existing issue and navigates back to the list', async () => {
    mockReferenceData()
    server.use(
      http.post(`${api.defaults.baseURL}/feedbacks`, async ({ request }) => {
        const body = (await request.json()) as { issueId: string; title: string }
        expect(body.issueId).toBe('issue-1')
        expect(body.title).toBe('My new feedback')
        return HttpResponse.json(
          {
            id: 'feedback-1',
            issueId: body.issueId,
            reviewerId: 'r1',
            title: body.title,
            description: '',
            status: 'open',
            priority: 'medium',
            createdAt: '',
            updatedAt: '',
            closedAt: null,
          },
          { status: 201 },
        )
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByLabelText('Tiêu đề feedback')

    await user.click(screen.getByRole('combobox', { name: 'Chọn issue' }))
    await user.click(await screen.findByRole('option', { name: /Existing issue/ }))
    await user.type(screen.getByLabelText('Tiêu đề feedback'), 'My new feedback')
    await user.click(screen.getByRole('button', { name: 'Tạo feedback' }))

    expect(await screen.findByText('Feedbacks list page')).toBeInTheDocument()
  })
})
```

- [ ] **Step 5: Run the tests to verify they fail**

Run: `pnpm test src/pages/feedback-create/index.test.tsx`
Expected: FAIL — `./index` (`src/pages/feedback-create/index.tsx`) doesn't exist yet.

- [ ] **Step 6: Implement `FeedbackCreatePage`**

Create `src/pages/feedback-create/index.tsx`:

```tsx
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FEEDBACK_PRIORITY_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useMeQuery } from '@/hooks/useAuth'
import { useCreateFeedbackMutation, useIssuesQuery } from '@/hooks/useFeedbacks'
import { useRepositoriesQuery } from '@/hooks/useRepositories'
import { useUsersQuery } from '@/hooks/useUsers'
import type { FeedbackPriority } from '@/types/feedback'
import {
  feedbackCreateFormSchema,
  type FeedbackCreateFormValues,
} from './feedback-create-form-schema'

const PRIORITY_OPTIONS: FeedbackPriority[] = ['low', 'medium', 'high', 'urgent']

export function FeedbackCreatePage() {
  const navigate = useNavigate()
  const meQuery = useMeQuery()
  const issuesQuery = useIssuesQuery()
  const repositoriesQuery = useRepositoriesQuery()
  const usersQuery = useUsersQuery()
  const createFeedbackMutation = useCreateFeedbackMutation()

  const {
    control,
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<FeedbackCreateFormValues>({
    resolver: zodResolver(feedbackCreateFormSchema),
    defaultValues: {
      issueMode: 'existing',
      repoMode: 'existing',
      priority: 'medium',
      assigneeIds: [],
    },
  })

  const issueMode = watch('issueMode')
  const repoMode = watch('repoMode')

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (meQuery.data?.role !== 'reviewer') {
    return <Navigate to={PATHS.feedbacks} replace />
  }

  const repositoriesById = new Map((repositoriesQuery.data ?? []).map((repo) => [repo.id, repo]))
  const developers = (usersQuery.data ?? []).filter(
    (user) => user.role === 'developer' && user.accountStatus === 'active',
  )

  const onSubmit = (values: FeedbackCreateFormValues) => {
    const issue =
      values.issueMode === 'existing'
        ? { mode: 'existing' as const, issueId: values.issueId! }
        : {
            mode: 'new' as const,
            issueTitle: values.newIssueTitle!,
            issueUrl: values.newIssueUrl,
            issueIid: values.newIssueIid,
            repository:
              values.repoMode === 'existing'
                ? { mode: 'existing' as const, repositoryId: values.repositoryId! }
                : {
                    mode: 'new' as const,
                    name: values.newRepoName!,
                    gitlabProjectUrl: values.newRepoUrl,
                    description: values.newRepoDescription,
                  },
          }

    createFeedbackMutation.mutate(
      {
        issue,
        title: values.title,
        description: values.description,
        priority: values.priority,
        assigneeIds: values.assigneeIds,
      },
      {
        onSuccess: () => navigate(PATHS.feedbacks),
        onError: (error) => setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tạo feedback mới</h1>

      <Card>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <Label>Issue</Label>
              <Controller
                control={control}
                name="issueMode"
                render={({ field }) => (
                  <RadioGroup value={field.value} onValueChange={field.onChange}>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="existing" id="issue-mode-existing" />
                      <Label htmlFor="issue-mode-existing">Issue có sẵn</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="new" id="issue-mode-new" />
                      <Label htmlFor="issue-mode-new">Issue mới</Label>
                    </div>
                  </RadioGroup>
                )}
              />

              {issueMode === 'existing' && (
                <div className="flex flex-col gap-2">
                  <Controller
                    control={control}
                    name="issueId"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="w-full" aria-label="Chọn issue">
                          <SelectValue placeholder="Chọn issue" />
                        </SelectTrigger>
                        <SelectContent>
                          {(issuesQuery.data ?? []).map((issue) => (
                            <SelectItem key={issue.id} value={issue.id}>
                              {repositoriesById.get(issue.repoId)?.name ?? '—'} —{' '}
                              {issue.issueTitle}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.issueId && (
                    <p className="text-sm text-destructive">{errors.issueId.message}</p>
                  )}
                </div>
              )}

              {issueMode === 'new' && (
                <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
                  <div className="flex flex-col gap-3">
                    <Label>Repository</Label>
                    <Controller
                      control={control}
                      name="repoMode"
                      render={({ field }) => (
                        <RadioGroup value={field.value} onValueChange={field.onChange}>
                          <div className="flex items-center gap-2">
                            <RadioGroupItem value="existing" id="repo-mode-existing" />
                            <Label htmlFor="repo-mode-existing">Repository có sẵn</Label>
                          </div>
                          <div className="flex items-center gap-2">
                            <RadioGroupItem value="new" id="repo-mode-new" />
                            <Label htmlFor="repo-mode-new">Repository mới</Label>
                          </div>
                        </RadioGroup>
                      )}
                    />

                    {repoMode === 'existing' && (
                      <div className="flex flex-col gap-2">
                        <Controller
                          control={control}
                          name="repositoryId"
                          render={({ field }) => (
                            <Select value={field.value} onValueChange={field.onChange}>
                              <SelectTrigger className="w-full" aria-label="Chọn repository">
                                <SelectValue placeholder="Chọn repository" />
                              </SelectTrigger>
                              <SelectContent>
                                {(repositoriesQuery.data ?? []).map((repo) => (
                                  <SelectItem key={repo.id} value={repo.id}>
                                    {repo.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                        {errors.repositoryId && (
                          <p className="text-sm text-destructive">
                            {errors.repositoryId.message}
                          </p>
                        )}
                      </div>
                    )}

                    {repoMode === 'new' && (
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="newRepoName">Tên repository</Label>
                          <Input id="newRepoName" {...register('newRepoName')} />
                          {errors.newRepoName && (
                            <p className="text-sm text-destructive">
                              {errors.newRepoName.message}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="newRepoUrl">GitLab project URL</Label>
                          <Input id="newRepoUrl" {...register('newRepoUrl')} />
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="newRepoDescription">Mô tả</Label>
                          <Textarea id="newRepoDescription" {...register('newRepoDescription')} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="newIssueTitle">Tiêu đề issue</Label>
                    <Input id="newIssueTitle" {...register('newIssueTitle')} />
                    {errors.newIssueTitle && (
                      <p className="text-sm text-destructive">{errors.newIssueTitle.message}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="newIssueUrl">Issue URL</Label>
                    <Input id="newIssueUrl" {...register('newIssueUrl')} />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="newIssueIid">Issue IID</Label>
                    <Input id="newIssueIid" {...register('newIssueIid')} />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="title">Tiêu đề feedback</Label>
              <Input id="title" aria-invalid={!!errors.title} {...register('title')} />
              {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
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

            <div className="flex flex-col gap-2">
              <Label>Assignees</Label>
              <Controller
                control={control}
                name="assigneeIds"
                render={({ field }) => (
                  <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                    {developers.length === 0 && (
                      <p className="text-sm text-muted-foreground">Không có developer nào.</p>
                    )}
                    {developers.map((developer) => (
                      <div key={developer.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`assignee-${developer.id}`}
                          checked={field.value.includes(developer.id)}
                          onCheckedChange={(checked) =>
                            field.onChange(
                              checked
                                ? [...field.value, developer.id]
                                : field.value.filter((id: string) => id !== developer.id),
                            )
                          }
                        />
                        <Label htmlFor={`assignee-${developer.id}`}>{developer.name}</Label>
                      </div>
                    ))}
                  </div>
                )}
              />
            </div>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

            <Button type="submit" disabled={createFeedbackMutation.isPending}>
              {createFeedbackMutation.isPending ? 'Đang tạo...' : 'Tạo feedback'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `pnpm test src/pages/feedback-create/index.test.tsx`
Expected: `Test Files 1 passed (1)`, `Tests 4 passed (4)`, exit code 0.

If a selector doesn't match the real rendered DOM, fix the *test* to match correct real behavior — the intent named in each test (redirect for non-reviewer, validation errors, conditional sections, successful create+navigate) is what must hold, not the exact query API guessed here. This page reuses the same Radix `Select`/`RadioGroup`/`Checkbox` primitives already proven to work under this project's jsdom setup (the `hasPointerCapture`/`scrollIntoView` polyfill already lives in `src/test/setup.ts` from earlier work — you should not need to touch it again here).

- [ ] **Step 8: Run the full suite and type-check**

Run: `pnpm test` — expect all pass (confirm real count).
Run: `pnpm build` — expect exit 0.
Run: `pnpm lint` — expect 0 errors, same pre-existing warning baseline (no new warnings from this page — watch specifically for `react-hooks/set-state-in-effect`-style findings given this form has several interacting pieces of state).

- [ ] **Step 9: Commit**

```bash
git add src/test/msw/handlers.ts src/pages/feedback-create/feedback-create-form-schema.ts src/pages/feedback-create/index.tsx src/pages/feedback-create/index.test.tsx
git commit -m "feat: implement FeedbackCreatePage (issue/repository selection + creation, feedback fields)"
```

---

### Task 4: Routing + "+ Tạo feedback" button on `FeedbacksPage`

**Files:**
- Modify: `src/routes/paths.ts` (add `PATHS.feedbackCreate`)
- Modify: `src/routes/index.tsx` (register the `feedbacks/new` route)
- Modify: `src/pages/feedbacks/index.tsx` (add the reviewer-only "+ Tạo feedback" button)
- Modify: `src/pages/feedbacks/index.test.tsx` (add tests for the button's visibility)

**Interfaces:**
- Consumes: `FeedbackCreatePage` (Task 3); `useMeQuery` (`src/hooks/useAuth.ts`); the default `/auth/me` MSW handler (Task 3, `src/test/msw/handlers.ts`).

- [ ] **Step 1: Add the create-feedback path**

Replace the full contents of `src/routes/paths.ts` with:

```ts
export const PATHS = {
  gate: '/gate',
  login: '/login',
  forcePasswordChange: '/force-password-change',
  dashboard: '/dashboard',
  feedbacks: '/feedbacks',
  feedbackCreate: '/feedbacks/new',
  feedbackDetail: (id: string) => `/feedbacks/${id}`,
} as const
```

- [ ] **Step 2: Register the route**

In `src/routes/index.tsx`, add the import and the route entry. The **full new file contents**:

```tsx
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'
import { GatePage } from '@/pages/gate'
import { ForcePasswordChangePage } from '@/pages/force-password-change'
import { FeedbacksPage } from '@/pages/feedbacks'
import { FeedbackCreatePage } from '@/pages/feedback-create'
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
              { path: 'feedbacks/new', element: <FeedbackCreatePage /> },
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

- [ ] **Step 3: Write the failing tests for the button**

In `src/pages/feedbacks/index.test.tsx`, add two new tests inside the existing `describe('FeedbacksPage', ...)` block (keep all existing tests exactly as they are):

```tsx
it('shows the "+ Tạo feedback" button for a reviewer', async () => {
  mockEndpoints()
  renderPage()

  expect(await screen.findByRole('button', { name: 'Tạo feedback' })).toBeInTheDocument()
})

it('hides the "+ Tạo feedback" button for a developer', async () => {
  server.use(
    http.get(`${api.defaults.baseURL}/auth/me`, () =>
      HttpResponse.json({ type: 'session', sub: 'dev-x', role: 'developer', iat: 0, exp: 0 }),
    ),
  )
  mockEndpoints()
  renderPage()
  await screen.findByText('Unhandled null check')

  expect(screen.queryByRole('button', { name: 'Tạo feedback' })).not.toBeInTheDocument()
})
```

(The file already imports `http`, `HttpResponse`, `api`, and `server` for its existing tests — reuse those imports, don't add duplicates.)

- [ ] **Step 4: Run the tests to verify they fail**

Run: `pnpm test src/pages/feedbacks/index.test.tsx`
Expected: FAIL — the button doesn't exist yet.

- [ ] **Step 5: Add the button to `FeedbacksPage`**

In `src/pages/feedbacks/index.tsx`:

Add these imports (alongside the existing ones):
```ts
import { Plus } from 'lucide-react'
import { useMeQuery } from '@/hooks/useAuth'
```

Add this line near the top of the component body (alongside the other hook calls):
```ts
const meQuery = useMeQuery()
```

Replace:
```tsx
      <h1 className="text-2xl font-semibold">Feedbacks</h1>
```
with:
```tsx
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Feedbacks</h1>
        {meQuery.data?.role === 'reviewer' && (
          <Button onClick={() => navigate(PATHS.feedbackCreate)}>
            <Plus className="size-4" />
            Tạo feedback
          </Button>
        )}
      </div>
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `pnpm test src/pages/feedbacks/index.test.tsx`
Expected: `Test Files 1 passed (1)`, `Tests 8 passed (8)`, exit code 0 (6 existing + 2 new).

- [ ] **Step 7: Run the full suite, lint, and build**

Run: `pnpm test` — expect all pass (confirm real count).
Run: `pnpm lint` — expect 0 errors, same baseline warnings.
Run: `pnpm build` — expect exit 0.

- [ ] **Step 8: Commit**

```bash
git add src/routes/paths.ts src/routes/index.tsx src/pages/feedbacks/index.tsx src/pages/feedbacks/index.test.tsx
git commit -m "feat: register /feedbacks/new route and add reviewer-only create button"
```

---

### Task 5: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Lint**

Run: `pnpm lint`
Expected: exits 0, 0 errors, same pre-existing warning baseline as before this plan (3 warnings: `TableData.tsx`, `badge.tsx`, `button.tsx`) — no new warnings from any file this plan touched.

- [ ] **Step 2: Type-check + build**

Run: `pnpm build`
Expected: exits 0.

- [ ] **Step 3: Full unit/component suite**

Run: `pnpm test`
Expected: all pass, exit code 0. Record the actual `Test Files N passed (N)` / `Tests M passed (M)` counts in your report.

- [ ] **Step 4: Full E2E suite**

Run: `pnpm test:e2e`
Expected: `2 passed`, exit code 0. If this fails with a CORS-related error (`Access-Control-Allow-Origin` containing more than one origin, or the backend otherwise unreachable), that's a known, already-documented backend environment issue (see `docs/backend-followups.md`, section 4) unrelated to this plan's frontend code — note it in your report rather than trying to fix the backend, but do try restarting the backend process once first (it may have simply drifted since the last session) before concluding it's the known issue.

- [ ] **Step 5: Manual sanity check with the reviewer account**

Log in as `HV0035` / `Hivelab123@` (reviewer — **do not change this password**) via `pnpm dev`, either in a real browser or a throwaway Playwright script (not a permanent test file — this exercises real backend data creation, which shouldn't become a repeatable automated test that pollutes the DB on every run). Confirm:
- The "+ Tạo feedback" button appears on `/feedbacks` and navigates to `/feedbacks/new`.
- Selecting "Issue có sẵn" and picking the real existing issue, filling in title, and submitting creates a feedback and navigates back to `/feedbacks`, where the new feedback is visible.
- Selecting "Issue mới" + "Repository mới", filling in a new repo name and new issue title plus feedback title, and submitting creates all three records and navigates back successfully.
- Logging in as `plan-verify-dev` (developer) and visiting `/feedbacks/new` directly redirects to `/feedbacks` without showing the form.

Note in your report whether this was done via a real browser or a script, and that it necessarily creates real (harmless, reusable) repository/issue/feedback records in the local dev DB — same precedent as `plan-verify-dev`, no delete endpoint exists to clean these up.
