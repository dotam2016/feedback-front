# Auth Foundation (Gate + Login + Protected Shell) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the template's demo login with the real App Access Gate → Login → Force-password-change flow against the live NestJS API, remove all unrelated template demo pages, and leave a working protected app shell (layout + dashboard placeholder) that later feature plans (feedbacks, comments, users, settings) will build on top of.

**Architecture:** React Router's `createBrowserRouter` gets a root `AuthGate` element that resolves `GET /auth/me` once (via TanStack Query) and exposes it to every child route through the shared query cache — no React Context needed. `GatePage`/`LoginPage`/`ForcePasswordChangePage` each read that same cached query plus a tiny persisted zustand flag (`hasPassedGate`) to decide whether to render their form or bounce via `<Navigate>`. A `RequireFullAuth` layout route protects everything under `AppLayout`. Axios talks to the NestJS backend with `withCredentials: true`; the backend owns all password/JWT logic via `HttpOnly` cookies — the frontend never touches a token.

**Tech Stack:** React + Vite + TypeScript (existing), React Router v7 (existing), TanStack Query v5 (existing), React Hook Form + Zod (existing), zustand v5 + its bundled `persist` middleware (existing dependency, no install needed), axios (existing), shadcn/ui components already in `src/components/ui`.

## Global Constraints

- **Not a git repository.** `git status` in this directory fails with "not a git repository". Do not add git commit steps; if the user wants version control later that's a separate decision.
- **No automated test runner exists in this repo** (no vitest/jest/testing-library in `package.json`). Verification per task uses `pnpm run build` (runs `tsc -b && vite build`), `pnpm run lint`, and a manual dev-server walkthrough (steps given explicitly per task) instead of automated tests. This is a deliberate deviation from TDD, forced by the existing codebase having zero test infrastructure — do not introduce a test framework as a side effect of this plan; that's a separate decision for the user to make.
- **Package manager is pnpm** (`pnpm-lock.yaml` present). Use `pnpm`, not `npm`/`yarn`, for every install/remove command.
- Backend (NestJS) runs locally at `http://localhost:3000` and is already confirmed working (gate/login/logout/me/users/settings endpoints manually verified with curl during planning). Frontend dev server runs at `http://localhost:5173` (Vite default) — the backend's CORS is already configured for that exact origin with `Access-Control-Allow-Credentials: true`, confirmed by curl.
- **Cookies are the only auth storage.** `axios` must use `withCredentials: true`. Never put a JWT/session token in `localStorage` or `zustand persist`. The ONE piece of client-persisted state allowed is `hasPassedGate: boolean` — a non-secret UX hint, not a credential; the backend re-validates everything server-side regardless of this hint.
- **Confirmed backend error shape:** every error response is `{ statusCode: number, error: string, message: string | string[] }` — `message` is a plain string for auth/business errors (e.g. `"Mật khẩu truy cập không đúng."`) but an **array of strings** for `class-validator` DTO validation errors (e.g. `["newPassword must be longer than or equal to 8 characters"]`). The axios layer must normalize `message` to always be `string[]` so callers have one shape to handle.
- **Anti-enumeration confirmed:** `POST /auth/login` returns the identical message `"Thông tin đăng nhập không đúng hoặc tài khoản không khả dụng."` for both an unknown username and a wrong password. Do not add any client logic that tries to distinguish these two cases.
- **Confirmed `/auth/me` response is minimal:** `{ type: 'session', sub: string, role: 'reviewer' | 'developer', iat: number, exp: number }` — no `name`, `username`, or `mustChangePassword`. There is also no `GET /users/me` endpoint. This means the richer profile fields (`name`, `mustChangePassword`) are only available from the `POST /auth/login` response, at the moment of login. This plan caches that response in the TanStack Query cache (key `['auth', 'profile']`, in-memory only, not persisted) for the duration of the SPA session. **Known, accepted gap:** after a hard page refresh, `mustChangePassword` enforcement and the header's display name reset (the header falls back to a role label, and a user who still has `mustChangePassword=true` server-side will land on the dashboard instead of being re-forced to change their password after a refresh). This is a backend API gap (missing fields on `/auth/me` / missing `GET /users/me`), not something fixable from the frontend — flag it to the user, do not attempt a workaround like storing profile data in `localStorage`.
- **`POST /auth/logout` clears both `app_session` and `app_gate_token`** cookies (confirmed via curl — both `Set-Cookie` headers had `Expires=Thu, 01 Jan 1970`). So the frontend's logout handler must also clear the local `hasPassedGate` hint, since the real gate cookie is gone too.
- Comment editor Markdown packages (`react-markdown`, `remark-gfm`, `rehype-sanitize`, `react-textarea-autosize`) are **out of scope** for this plan — that decision is already made but belongs to a future "Comments" plan. This plan only removes `ckeditor5`/`CKEditorField` because they become dead code once the demo pages using them are deleted.
- Demo/template content being removed in this plan (confirmed decision from prior session): `careers`, `blog-news`, `research`, `sns`, `board`, `privacy-policy`, `form` (component showcase), and the demo `admin-user` page — plus the `"42dot"` / `"CONTENTS MANAGEMENT SYSTEM"` branding, replaced by `APP_NAME = 'Issue Feedback Tracker'` (the plan doc's recommended project name, mục 24).
- Every new/modified `.ts`/`.tsx` file must satisfy `tsconfig.app.json`'s `noUnusedLocals`/`noUnusedParameters`/`verbatimModuleSyntax` (type-only imports must use `import type`).

---

### Task 1: Env config, axios client, and auth/account types & services

**Files:**
- Modify: `.env.example`
- Create: `.env` (local only — already gitignored via `.gitignore`'s `.env` / `.env.*` / `!.env.example` rules)
- Modify: `src/lib/axios.ts`
- Create: `src/types/auth.ts`
- Create: `src/services/auth.service.ts`
- Create: `src/services/account.service.ts`

**Interfaces:**
- Produces: `api` (axios instance) and `ApiErrorBody` type from `src/lib/axios.ts`; `UserRole`, `AccountStatus`, `GateResponse`, `GatePayload`, `LoginResponse`, `LoginPayload`, `MeResponse`, `ChangePasswordPayload` types from `src/types/auth.ts`; `authService.{gate,login,logout,me}` from `src/services/auth.service.ts`; `accountService.changeMyPassword` from `src/services/account.service.ts`. Every later task consumes these exact names.

- [ ] **Step 1: Point the frontend at the local NestJS API**

Update `.env.example`:

```env
VITE_API_BASE_URL=http://localhost:3000
```

Create `.env` (same content — this is the real local dev value, the file is gitignored):

```env
VITE_API_BASE_URL=http://localhost:3000
```

- [ ] **Step 2: Rewrite the axios client with credentials + normalized errors**

Replace the full contents of `src/lib/axios.ts`:

```ts
import axios from 'axios'

export interface ApiErrorBody {
  statusCode: number
  error: string
  message: string[]
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.response) {
      return Promise.reject(error)
    }

    const body = error.response.data as { message?: string | string[]; error?: string }
    const normalized: ApiErrorBody = {
      statusCode: error.response.status,
      error: body?.error ?? 'Error',
      message: Array.isArray(body?.message)
        ? body.message
        : [body?.message ?? 'Đã có lỗi xảy ra.'],
    }
    return Promise.reject(normalized)
  },
)
```

- [ ] **Step 3: Add auth/account types**

Create `src/types/auth.ts`:

```ts
export type UserRole = 'reviewer' | 'developer'
export type AccountStatus = 'active' | 'temporarily_locked' | 'disabled'

export interface GateResponse {
  success: boolean
}

export interface GatePayload {
  password: string
}

export interface LoginResponse {
  id: string
  username: string
  name: string
  role: UserRole
  mustChangePassword: boolean
}

export interface LoginPayload {
  username: string
  password: string
}

export interface MeResponse {
  type: 'session'
  sub: string
  role: UserRole
  iat: number
  exp: number
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}
```

- [ ] **Step 4: Add the auth service**

Create `src/services/auth.service.ts`:

```ts
import { api } from '@/lib/axios'
import type {
  GatePayload,
  GateResponse,
  LoginPayload,
  LoginResponse,
  MeResponse,
} from '@/types/auth'

export const authService = {
  async gate(payload: GatePayload): Promise<GateResponse> {
    const { data } = await api.post<GateResponse>('/auth/gate', payload)
    return data
  },

  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await api.post<LoginResponse>('/auth/login', payload)
    return data
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout')
  },

  async me(): Promise<MeResponse> {
    const { data } = await api.get<MeResponse>('/auth/me')
    return data
  },
}
```

- [ ] **Step 5: Add the account service (change-my-password)**

Create `src/services/account.service.ts`:

```ts
import { api } from '@/lib/axios'
import type { ChangePasswordPayload } from '@/types/auth'

export const accountService = {
  async changeMyPassword(payload: ChangePasswordPayload): Promise<void> {
    await api.post('/users/me/change-password', payload)
  },
}
```

- [ ] **Step 6: Verify the build is still clean**

Run: `pnpm run build`
Expected: exits 0, no TypeScript errors (these are new, currently-unused-by-anything files, so this only checks they're internally well-typed).

---

### Task 2: Gate-hint store, auth query hooks, and route path constants

**Files:**
- Create: `src/stores/auth.store.ts`
- Create: `src/routes/paths.ts`
- Create: `src/hooks/useAuth.ts`

**Interfaces:**
- Consumes: `authService`, `accountService`, `ApiErrorBody` from Task 1; `queryClient` pattern from existing `src/lib/query-client.ts` (via `useQueryClient()`).
- Produces: `useAuthStore` (zustand hook) with shape `{ hasPassedGate: boolean; markGatePassed(): void; clearGatePassed(): void }`; `PATHS` constant object (`gate`, `login`, `forcePasswordChange`, `dashboard`); `useMeQuery()`, `useLoginProfile()`, `useGateMutation()`, `useLoginMutation()`, `useLogoutMutation()`, `useChangePasswordMutation()` from `src/hooks/useAuth.ts`. All later pages/guards import these exact names.

- [ ] **Step 1: Gate-hint store**

Create `src/stores/auth.store.ts`:

```ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthGateState {
  hasPassedGate: boolean
  markGatePassed: () => void
  clearGatePassed: () => void
}

export const useAuthStore = create<AuthGateState>()(
  persist(
    (set) => ({
      hasPassedGate: false,
      markGatePassed: () => set({ hasPassedGate: true }),
      clearGatePassed: () => set({ hasPassedGate: false }),
    }),
    { name: 'feedback-tracker-auth-gate' },
  ),
)
```

- [ ] **Step 2: Route path constants**

Create `src/routes/paths.ts`:

```ts
export const PATHS = {
  gate: '/gate',
  login: '/login',
  forcePasswordChange: '/force-password-change',
  dashboard: '/dashboard',
} as const
```

- [ ] **Step 3: Auth query/mutation hooks**

Create `src/hooks/useAuth.ts`:

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authService } from '@/services/auth.service'
import { accountService } from '@/services/account.service'
import { useAuthStore } from '@/stores/auth.store'
import type { ApiErrorBody } from '@/lib/axios'
import type {
  ChangePasswordPayload,
  GatePayload,
  GateResponse,
  LoginPayload,
  LoginResponse,
  MeResponse,
} from '@/types/auth'

const ME_QUERY_KEY = ['auth', 'me'] as const
const PROFILE_QUERY_KEY = ['auth', 'profile'] as const

export const GATE_NOT_PASSED_MESSAGE = 'App access gate not passed.'

export function useMeQuery() {
  return useQuery<MeResponse, ApiErrorBody>({
    queryKey: ME_QUERY_KEY,
    queryFn: authService.me,
    retry: false,
    staleTime: 0,
  })
}

/** Cache-only: populated by useLoginMutation's onSuccess. Resets to null on hard refresh (see Global Constraints). */
export function useLoginProfile() {
  return useQuery<LoginResponse | null>({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: () => Promise.resolve(null),
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

export function useGateMutation() {
  const markGatePassed = useAuthStore((state) => state.markGatePassed)

  return useMutation<GateResponse, ApiErrorBody, GatePayload>({
    mutationFn: authService.gate,
    onSuccess: () => markGatePassed(),
  })
}

export function useLoginMutation() {
  const queryClient = useQueryClient()
  const clearGatePassed = useAuthStore((state) => state.clearGatePassed)

  return useMutation<LoginResponse, ApiErrorBody, LoginPayload>({
    mutationFn: authService.login,
    onSuccess: (data) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, data)
      queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY })
    },
    onError: (error) => {
      if (error.message.includes(GATE_NOT_PASSED_MESSAGE)) {
        clearGatePassed()
      }
    },
  })
}

export function useLogoutMutation() {
  const queryClient = useQueryClient()
  const clearGatePassed = useAuthStore((state) => state.clearGatePassed)

  return useMutation<void, ApiErrorBody, void>({
    mutationFn: authService.logout,
    onSettled: () => {
      // Backend clears app_gate_token on logout too (confirmed via curl), so drop the local hint as well.
      clearGatePassed()
      queryClient.setQueryData(PROFILE_QUERY_KEY, null)
      queryClient.removeQueries({ queryKey: ME_QUERY_KEY })
    },
  })
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient()

  return useMutation<void, ApiErrorBody, ChangePasswordPayload>({
    mutationFn: accountService.changeMyPassword,
    onSuccess: () => {
      queryClient.setQueryData<LoginResponse | null>(PROFILE_QUERY_KEY, (current) =>
        current ? { ...current, mustChangePassword: false } : current,
      )
    },
  })
}
```

- [ ] **Step 4: Verify the build is still clean**

Run: `pnpm run build`
Expected: exits 0, no TypeScript errors. Nothing renders these hooks yet, so there's no manual browser check for this task — they get exercised end-to-end in Task 4.

---

### Task 3: Remove template demo pages and rewire the router

**Files:**
- Delete: `src/pages/careers/index.tsx`
- Delete: `src/pages/blog-news/index.tsx`
- Delete: `src/pages/blog-news/BlogNewsPage.columns.tsx`
- Delete: `src/pages/board/index.tsx`
- Delete: `src/pages/research/index.tsx`
- Delete: `src/pages/sns/index.tsx`
- Delete: `src/pages/privacy-policy/index.tsx`
- Delete: `src/pages/form/index.tsx`
- Delete: `src/pages/admin-user/index.tsx`
- Delete: `src/pages/admin-user/UsersPage.columns.tsx`
- Delete: `src/components/CKEditorField.tsx`
- Delete: `src/features/users/UserFormDialog.tsx`
- Delete: `src/features/users/user-form-schema.ts`
- Delete: `src/services/blog-posts.service.ts`
- Delete: `src/services/users.service.ts`
- Delete: `src/types/blog-post.ts`
- Delete: `src/types/user.ts`
- Modify: `package.json` (drop `ckeditor5` dependency, via `pnpm remove`)
- Modify: `src/constants/constant.tsx` (add `APP_NAME`)
- Modify: `src/routes/index.tsx` (drop all deleted-page routes)

**Interfaces:**
- Consumes: nothing new.
- Produces: `APP_NAME` constant from `src/constants/constant.tsx`, used by Task 4/5 pages and layout.

Confirmed safe to delete: `CKEditorField` is only imported by `src/pages/form/index.tsx` (grep verified — no other consumer). `UserFormDialog`/`user-form-schema` are only imported by `src/pages/admin-user/index.tsx` / `UsersPage.columns.tsx`. `users.service.ts`/`types/user.ts` (the fake `{id:number,name,email,phone}` shape) are only imported by the same demo admin-user page — a real, API-shaped version will be built in a future "user management" plan. `blog-posts.service.ts`/`types/blog-post.ts` are only imported by `blog-news`.

- [ ] **Step 1: Delete the demo pages, their exclusive components, and dead services/types**

```bash
rm -rf src/pages/careers src/pages/blog-news src/pages/board src/pages/research src/pages/sns src/pages/privacy-policy src/pages/form src/pages/admin-user
rm -f src/components/CKEditorField.tsx
rm -rf src/features/users
rm -f src/services/blog-posts.service.ts src/services/users.service.ts
rm -f src/types/blog-post.ts src/types/user.ts
```

- [ ] **Step 2: Drop the now-unused `ckeditor5` dependency**

```bash
pnpm remove ckeditor5
```

Expected: `package.json` and `pnpm-lock.yaml` updated, `node_modules/ckeditor5` removed.

- [ ] **Step 3: Add the app branding constant**

Modify `src/constants/constant.tsx` — add below the existing `PAGE_SIZE_OPTIONS` line:

```ts
export const PAGE_SIZE_OPTIONS = [10, 20, 50]
export const APP_NAME = 'Issue Feedback Tracker'
```

- [ ] **Step 4: Rewire the router to only the pages that still exist**

Replace the full contents of `src/routes/index.tsx`:

```tsx
import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <AppLayout />,
    children: [{ index: true, element: <DashboardPage /> }],
  },
])
```

(This is an intermediate state — Task 4 replaces it again with the gated/protected version. Keeping it buildable at every step is the point.)

- [ ] **Step 5: Verify the app still builds and boots**

Run: `pnpm run build`
Expected: exits 0, no errors about missing modules (confirms nothing outside the deleted folders imported them).

Run: `pnpm run lint`
Expected: exits 0.

Run: `pnpm dev`, open `http://localhost:5173/` in a browser.
Expected: the old demo `AppLayout` renders with its sidebar (still showing stale nav links to deleted pages at this point — that's fixed in Task 5, not here) and the `DashboardPage` demo stats. No console errors about missing chunks/imports.

---

### Task 4: Gate, Login, Force-password-change pages + route protection + logout wiring

**Files:**
- Create: `src/pages/gate/gate-form-schema.ts`
- Create: `src/pages/gate/index.tsx`
- Modify: `src/pages/login/login-form-schema.ts` (no content change needed — verify it still matches)
- Modify: `src/pages/login/index.tsx` (rewrite to call the real API)
- Create: `src/pages/force-password-change/change-password-form-schema.ts`
- Create: `src/pages/force-password-change/index.tsx`
- Create: `src/routes/AuthGate.tsx`
- Create: `src/routes/RequireFullAuth.tsx`
- Modify: `src/routes/index.tsx` (full protected router)
- Modify: `src/layouts/AppLayout.tsx` (wire the existing logout button only — full rebrand is Task 5)

**Interfaces:**
- Consumes: `PATHS`, `useAuthStore`, `useMeQuery`, `useGateMutation`, `useLoginMutation`, `useChangePasswordMutation`, `useLoginProfile`, `useLogoutMutation`, `APP_NAME` from Tasks 1–3.
- Produces: `GatePage`, `LoginPage`, `ForcePasswordChangePage` components; `AuthGate`, `RequireFullAuth` route guard components. Task 5 imports `AuthGate`/`RequireFullAuth` unchanged.

- [ ] **Step 1: Gate form schema**

Create `src/pages/gate/gate-form-schema.ts`:

```ts
import { z } from 'zod'

export const gateFormSchema = z.object({
  password: z.string().min(1, 'Vui lòng nhập mật khẩu truy cập'),
})

export type GateFormValues = z.infer<typeof gateFormSchema>
```

- [ ] **Step 2: Gate page**

Create `src/pages/gate/index.tsx`:

```tsx
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useAuthStore } from '@/stores/auth.store'
import { useGateMutation } from '@/hooks/useAuth'
import { gateFormSchema, type GateFormValues } from './gate-form-schema'

export function GatePage() {
  const navigate = useNavigate()
  const hasPassedGate = useAuthStore((state) => state.hasPassedGate)
  const gateMutation = useGateMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<GateFormValues>({
    resolver: zodResolver(gateFormSchema),
    defaultValues: { password: '' },
  })

  if (hasPassedGate) {
    return <Navigate to={PATHS.login} replace />
  }

  const onSubmit = (values: GateFormValues) => {
    gateMutation.mutate(values, {
      onSuccess: () => navigate(PATHS.login),
      onError: (error) => setError('root', { message: error.message[0] }),
    })
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex flex-col items-center gap-1">
        <span className="text-2xl font-bold text-primary">{APP_NAME}</span>
      </div>

      <Card className="w-full max-w-sm">
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Mật khẩu truy cập</Label>
              <Input
                id="password"
                type="password"
                autoComplete="off"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

            <Button type="submit" className="w-full" disabled={gateMutation.isPending}>
              {gateMutation.isPending ? 'Đang kiểm tra...' : 'Tiếp tục'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 3: Rewrite the login page against the real API**

Confirm `src/pages/login/login-form-schema.ts` is unchanged (already correct):

```ts
import { z } from 'zod'

export const loginFormSchema = z.object({
  username: z.string().min(1, 'Vui lòng nhập tài khoản'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
})

export type LoginFormValues = z.infer<typeof loginFormSchema>
```

Replace the full contents of `src/pages/login/index.tsx`:

```tsx
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useAuthStore } from '@/stores/auth.store'
import { useLoginMutation } from '@/hooks/useAuth'
import { loginFormSchema, type LoginFormValues } from './login-form-schema'

export function LoginPage() {
  const navigate = useNavigate()
  const hasPassedGate = useAuthStore((state) => state.hasPassedGate)
  const loginMutation = useLoginMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { username: '', password: '' },
  })

  if (!hasPassedGate) {
    return <Navigate to={PATHS.gate} replace />
  }

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values, {
      onSuccess: (data) => {
        navigate(data.mustChangePassword ? PATHS.forcePasswordChange : PATHS.dashboard)
      },
      onError: (error) => setError('root', { message: error.message[0] }),
    })
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex flex-col items-center gap-1">
        <span className="text-2xl font-bold text-primary">{APP_NAME}</span>
      </div>

      <Card className="w-full max-w-sm">
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="username">Tài khoản</Label>
              <Input
                id="username"
                autoComplete="username"
                aria-invalid={!!errors.username}
                {...register('username')}
              />
              {errors.username && (
                <p className="text-sm text-destructive">{errors.username.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Mật khẩu</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

            <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
```

Note: the old "Quên mật khẩu?" (forgot password) button is intentionally dropped — the plan doc has no self-service password reset feature (mục 5.6.8/10.3: only a Reviewer can create/reset accounts), so a forgot-password link would point nowhere.

- [ ] **Step 4: Force-password-change form schema**

Create `src/pages/force-password-change/change-password-form-schema.ts`:

```ts
import { z } from 'zod'

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z.string().min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Mật khẩu nhập lại không khớp',
    path: ['confirmPassword'],
  })

export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>
```

(The `min(8)` matches the backend's confirmed validation message: `"newPassword must be longer than or equal to 8 characters"`.)

- [ ] **Step 5: Force-password-change page**

Create `src/pages/force-password-change/index.tsx`:

```tsx
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useChangePasswordMutation, useLoginProfile, useMeQuery } from '@/hooks/useAuth'
import {
  changePasswordFormSchema,
  type ChangePasswordFormValues,
} from './change-password-form-schema'

export function ForcePasswordChangePage() {
  const navigate = useNavigate()
  const meQuery = useMeQuery()
  const loginProfile = useLoginProfile()
  const changePasswordMutation = useChangePasswordMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (meQuery.isError) {
    return <Navigate to={PATHS.login} replace />
  }

  if (loginProfile.data && !loginProfile.data.mustChangePassword) {
    return <Navigate to={PATHS.dashboard} replace />
  }

  const onSubmit = (values: ChangePasswordFormValues) => {
    changePasswordMutation.mutate(
      { currentPassword: values.currentPassword, newPassword: values.newPassword },
      {
        onSuccess: () => navigate(PATHS.dashboard),
        onError: (error) => setError('root', { message: error.message[0] }),
      },
    )
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex flex-col items-center gap-1">
        <span className="text-2xl font-bold text-primary">{APP_NAME}</span>
      </div>

      <Card className="w-full max-w-sm">
        <CardContent>
          <div className="mb-4 flex flex-col gap-1">
            <h1 className="text-lg font-semibold">Đổi mật khẩu</h1>
            <p className="text-sm text-muted-foreground">
              Tài khoản của bạn đang dùng mật khẩu tạm thời. Vui lòng đặt mật khẩu mới trước khi
              tiếp tục.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="currentPassword">Mật khẩu hiện tại</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.currentPassword}
                {...register('currentPassword')}
              />
              {errors.currentPassword && (
                <p className="text-sm text-destructive">{errors.currentPassword.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="newPassword">Mật khẩu mới</Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.newPassword}
                {...register('newPassword')}
              />
              {errors.newPassword && (
                <p className="text-sm text-destructive">{errors.newPassword.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="confirmPassword">Nhập lại mật khẩu mới</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.confirmPassword}
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
              )}
            </div>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

            <Button type="submit" className="w-full" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? 'Đang lưu...' : 'Đổi mật khẩu'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 6: Root auth boundary**

Create `src/routes/AuthGate.tsx`:

```tsx
import { Outlet } from 'react-router-dom'
import { useMeQuery } from '@/hooks/useAuth'

export function AuthGate() {
  const meQuery = useMeQuery()

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  return <Outlet />
}
```

- [ ] **Step 7: Protected-branch guard**

Create `src/routes/RequireFullAuth.tsx`:

```tsx
import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useMeQuery } from '@/hooks/useAuth'
import { PATHS } from '@/routes/paths'

export function RequireFullAuth() {
  const meQuery = useMeQuery()
  const hasPassedGate = useAuthStore((state) => state.hasPassedGate)

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (meQuery.isError) {
    return <Navigate to={hasPassedGate ? PATHS.login : PATHS.gate} replace />
  }

  return <Outlet />
}
```

- [ ] **Step 8: Wire the full protected router**

Replace the full contents of `src/routes/index.tsx`:

```tsx
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'
import { GatePage } from '@/pages/gate'
import { ForcePasswordChangePage } from '@/pages/force-password-change'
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
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to={PATHS.dashboard} replace /> },
    ],
  },
])
```

- [ ] **Step 9: Wire the existing logout button**

Modify `src/layouts/AppLayout.tsx` — this is a small, surgical edit (full rebrand comes in Task 5). Find the import line:

```tsx
import { NavLink, Outlet, useLocation } from 'react-router-dom'
```

Replace with:

```tsx
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
```

Add two new imports right after the existing `import { Button } from '@/components/ui/button'` line:

```tsx
import { PATHS } from '@/routes/paths'
import { useLogoutMutation } from '@/hooks/useAuth'
```

Inside `export function AppLayout() {`, right after the existing `const toggleDarkMode = useUIStore((state) => state.toggleDarkMode)` line, add:

```tsx
const navigate = useNavigate()
const logoutMutation = useLogoutMutation()

const handleLogout = () => {
  logoutMutation.mutate(undefined, {
    onSuccess: () => navigate(PATHS.gate),
  })
}
```

Find the logout button:

```tsx
            <Button variant="ghost" size="icon">
              <LogOut className="size-4" />
            </Button>
```

Replace with:

```tsx
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="size-4" />
            </Button>
```

- [ ] **Step 10: Verify the build**

Run: `pnpm run build`
Expected: exits 0, no TypeScript errors.

- [ ] **Step 11: Manual golden-path walkthrough**

Prerequisite: the NestJS backend must be running locally on port 3000 (already confirmed working during planning).

Run: `pnpm dev`, open `http://localhost:5173/` in a fresh **incognito/private window** (so no cookies/localStorage carry over from earlier manual API testing).

1. Visit `http://localhost:5173/` → expect redirect to `/gate`.
2. Submit an empty password → expect the Zod message "Vui lòng nhập mật khẩu truy cập".
3. Submit a wrong password → expect the backend message "Mật khẩu truy cập không đúng." shown under the form.
4. Submit `Hivelab123@` → expect redirect to `/login`.
5. Reload the page at `/login` → expect to stay on `/login` (the gate hint persisted).
6. Submit wrong credentials (e.g. `HV0035` / `wrongpass`) → expect "Thông tin đăng nhập không đúng hoặc tài khoản không khả dụng." shown under the form.
7. Submit `HV0035` / `Hivelab123@` → expect redirect to `/force-password-change` (this seeded account has `mustChangePassword: true`).
8. Submit a `newPassword` shorter than 8 characters → expect the Zod message "Mật khẩu mới phải có ít nhất 8 ký tự".
9. Submit mismatched `newPassword`/`confirmPassword` → expect "Mật khẩu nhập lại không khớp" under the confirm field.
10. Submit the wrong `currentPassword` → expect "Mật khẩu hiện tại không đúng." shown under the form.
11. **Important:** do NOT actually complete a real password change on the seeded `HV0035` account in this step — that would change the team's shared reviewer credential. Stop after confirming the error states in steps 8–10 render correctly; full happy-path completion of this form is verified in Task 5 using a disposable test account (see Task 5, Step 4).
12. Open a new tab to `http://localhost:5173/dashboard` directly (still not logged in in this browser session) → expect redirect to `/gate` (since gate hint is per-browser via localStorage and this is the same browser/incognito session, it'll actually redirect to `/login` if the gate hint is already set from step 4 — either outcome is correct depending on what's persisted; the key assertion is it does NOT show the dashboard).

---

### Task 5: AppLayout rebrand, real user info, dashboard placeholder, full regression

**Files:**
- Modify: `src/layouts/AppLayout.tsx` (full rewrite — supersedes Task 4's small edit)
- Modify: `src/pages/dashboard/index.tsx` (remove fake stats, show real greeting)

**Interfaces:**
- Consumes: `APP_NAME`, `PATHS`, `useMeQuery`, `useLoginProfile`, `useLogoutMutation` from earlier tasks.
- Produces: nothing new consumed by later plans yet — this is the last task of this plan. Future feature plans (feedbacks/issues/repositories/users/settings) will add entries to the `navItems` array defined here.

- [ ] **Step 1: Full AppLayout rewrite**

Replace the full contents of `src/layouts/AppLayout.tsx`:

```tsx
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, Home, LogOut, Moon, PanelLeft, Sun } from 'lucide-react'
import { useUIStore } from '@/stores/ui.store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useLoginProfile, useLogoutMutation, useMeQuery } from '@/hooks/useAuth'

const navItems = [{ to: PATHS.dashboard, label: 'Dashboard', icon: Home, end: true }]

const ROLE_LABEL: Record<string, string> = {
  reviewer: 'Reviewer',
  developer: 'Developer',
}

function Breadcrumb() {
  const location = useLocation()
  const activeItem =
    navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) ?? navItems[0]

  return (
    <nav className="flex items-center gap-2 text-sm text-muted-foreground">
      <Home className="size-4" />
      <span>{APP_NAME}</span>
      <ChevronRight className="size-3.5" />
      <span className="font-medium text-primary uppercase">{activeItem.label}</span>
    </nav>
  )
}

/** Fades/collapses without unmounting, so the sidebar-width transition stays in sync instead of popping. */
function CollapsibleText({
  isVisible,
  className,
  children,
}: {
  isVisible: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'overflow-hidden whitespace-nowrap transition-opacity duration-200 ease-in-out',
        isVisible ? 'opacity-100 delay-100' : 'opacity-0 delay-0',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function AppLayout() {
  const navigate = useNavigate()
  const isSidebarOpen = useUIStore((state) => state.isSidebarOpen)
  const toggleSidebar = useUIStore((state) => state.toggleSidebar)
  const isDarkMode = useUIStore((state) => state.isDarkMode)
  const toggleDarkMode = useUIStore((state) => state.toggleDarkMode)
  const meQuery = useMeQuery()
  const loginProfile = useLoginProfile()
  const logoutMutation = useLogoutMutation()

  useEffect(() => {
    const root = document.documentElement
    // Suspend all transitions while the theme class flips, then restore them
    // on the next frame — otherwise every element's own color transition
    // fires at a slightly different time and the swap reads as a stutter.
    root.classList.add('theme-transitioning')
    root.classList.toggle('dark', isDarkMode)
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('theme-transitioning')
      })
    })
    return () => cancelAnimationFrame(raf)
  }, [isDarkMode])

  const displayName = loginProfile.data?.name ?? ''
  const roleLabel = meQuery.data ? (ROLE_LABEL[meQuery.data.role] ?? meQuery.data.role) : ''
  const avatarInitial = (displayName || roleLabel).charAt(0).toUpperCase() || '?'

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => navigate(PATHS.gate),
    })
  }

  return (
    <div className="flex min-h-svh">
      <aside
        className={cn(
          'sticky top-0 flex h-svh min-w-0 shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-in-out',
          isSidebarOpen ? 'w-64' : 'w-16',
        )}
      >
        <div className="flex h-16 flex-col justify-center px-5">
          <span className="text-xl font-bold whitespace-nowrap text-primary">{APP_NAME}</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3 py-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground',
                )
              }
            >
              <Icon className="size-4 shrink-0" />
              <CollapsibleText isVisible={isSidebarOpen}>{label}</CollapsibleText>
            </NavLink>
          ))}
        </nav>
        <CollapsibleText
          isVisible={isSidebarOpen}
          className="px-5 py-4 text-xs text-muted-foreground"
        >
          © {new Date().getFullYear()} {APP_NAME}
        </CollapsibleText>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleSidebar}>
              <PanelLeft className="size-4" />
            </Button>
            <NavLink to={PATHS.dashboard} className="inline-flex">
              <Button variant="ghost" size="icon">
                <Home className="size-4" />
              </Button>
            </NavLink>
            <Button variant="ghost" size="sm" onClick={toggleDarkMode}>
              {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
              {isDarkMode ? 'Light' : 'Dark'}
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
              {avatarInitial}
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-medium">{displayName || roleLabel}</span>
              {displayName && <span className="text-xs text-muted-foreground">{roleLabel}</span>}
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>

        <main className="flex-1 p-6">
          <Breadcrumb />
          <div className="mt-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Dashboard placeholder without fake data**

Replace the full contents of `src/pages/dashboard/index.tsx`:

```tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useLoginProfile, useMeQuery } from '@/hooks/useAuth'

const ROLE_LABEL: Record<string, string> = {
  reviewer: 'Reviewer',
  developer: 'Developer',
}

export function DashboardPage() {
  const meQuery = useMeQuery()
  const loginProfile = useLoginProfile()

  const displayName = loginProfile.data?.name
  const roleLabel = meQuery.data ? (ROLE_LABEL[meQuery.data.role] ?? meQuery.data.role) : ''

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Xin chào{displayName ? `, ${displayName}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Vai trò hiện tại: {roleLabel}
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 3: Verify the build**

Run: `pnpm run build`
Expected: exits 0, no TypeScript errors.

Run: `pnpm run lint`
Expected: exits 0.

- [ ] **Step 4: Full manual regression, including a disposable-account happy path for force-password-change**

Prerequisite: NestJS backend running on port 3000.

First, create a disposable test account via curl so the real `HV0035` reviewer credential is never mutated (needs a valid reviewer session cookie — reuse the flow from Task 4's manual walkthrough, or run gate+login first):

```bash
COOKIE_JAR=/tmp/plan-verify-cookies.txt
rm -f "$COOKIE_JAR"
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" -X POST http://localhost:3000/auth/gate \
  -H "Content-Type: application/json" -d '{"password":"Hivelab123@"}' >/dev/null
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" -d '{"username":"HV0035","password":"Hivelab123@"}' >/dev/null
curl -s -b "$COOKIE_JAR" -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"username":"plan-verify-dev","email":"plan-verify-dev@example.com","password":"Hivelab123@","role":"developer"}'
```

Expected: a JSON profile back with `"mustChangePassword":true` (or similar — the `POST /users` DTO/response wasn't tested during planning; if this call 400s, read the error body, it will name the missing/invalid field).

Now, in a fresh incognito window at `http://localhost:5173/`:

1. Gate with `Hivelab123@` → login with `plan-verify-dev` / `Hivelab123@` → expect redirect to `/force-password-change`.
2. Complete the form with a real new password (e.g. `currentPassword=Hivelab123@`, `newPassword=NewTestPass123`, `confirmPassword=NewTestPass123`) → expect redirect to `/dashboard`, header shows the role "Developer" (no display name — `POST /users`'s response shape wasn't part of `useLoginProfile`'s cache since this account never called `/auth/login` through the mutation... re-check: it did, in step 1 above through the UI. Confirm the header actually shows a name, and adjust the "no display name" expectation in this checklist if it does).
3. Reload the page → confirm you stay on `/dashboard` (session cookie persists) but the header now falls back to just the role label (documented gap — `loginProfile` cache resets on refresh).
4. Click the logout button → expect redirect to `/gate`.
5. Reload `/dashboard` directly → expect redirect to `/gate` (both cookies were cleared by logout).
6. Log back in as `HV0035` / `Hivelab123@` (still has `mustChangePassword: true`, untouched by this test) → confirm the force-password-change gate still appears for it, then navigate away without submitting (do not change the real credential).

Report any deviation from the expected outcomes above — most likely spots for surprises are the exact `POST /users` request/response shape (not verified during planning) and whatever `useLoginProfile` actually contains for a freshly-created account.

---

## What's explicitly NOT in this plan

Per the plan doc's route list (mục 9) and this session's scope discussion, everything below is deliberately deferred to future plans and has no code in this plan: `/feedbacks*`, `/developers*`, `/issues`, `/settings/*`, `/admin/users*` (real user management — the demo one was deleted in Task 3), `/admin/storage-cleanup`, `/comments/:commentId`, the Markdown comment editor stack (`react-markdown`/`remark-gfm`/`rehype-sanitize`/`react-textarea-autosize`), and WebSocket notifications.
