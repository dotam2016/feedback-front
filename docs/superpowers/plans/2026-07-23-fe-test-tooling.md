# FE Test Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up a working unit/component + E2E test stack for the frontend (currently has zero test tooling), so future feature work (feedback list page and beyond) can be built with tests from the start.

**Architecture:** Vitest (reusing the existing Vite config, no separate `vitest.config.ts`) + React Testing Library + `@testing-library/jest-dom` + `@testing-library/user-event` for unit/component tests, with MSW intercepting requests made through the shared `src/lib/axios.ts` `api` instance for network mocking. `@playwright/test` for E2E, pointed at the Vite dev server. Every layer is proven with a real smoke test, not just config.

**Tech Stack:** vitest, jsdom, @testing-library/react, @testing-library/jest-dom, @testing-library/user-event, msw, @playwright/test — added on top of the existing React 19 + Vite 8 + TypeScript 6 + pnpm stack.

## Global Constraints

- Package manager is **pnpm** (repo already has `pnpm-lock.yaml`) — always use `pnpm add` / `pnpm exec`, never `npm`/`yarn`.
- Vitest config lives **inside the existing `vite.config.ts`** via `/// <reference types="vitest/config" />` — do not create a separate `vitest.config.ts` (would duplicate the `@` alias and the react/tailwind plugins).
- Unit/component tests are **co-located** as `*.test.ts`/`*.test.tsx` next to the file under test (e.g. `src/lib/utils.test.ts`), not in a separate `__tests__` folder.
- E2E tests live in `e2e/*.spec.ts` at the repo root (not under `src`, since they aren't tied to one page/component).
- npm scripts must be exactly: `test` → `vitest run`, `test:watch` → `vitest`, `test:e2e` → `playwright test`.
- No CI setup, no `eslint-plugin-testing-library` — explicitly out of scope for this plan (see spec `docs/superpowers/specs/2026-07-23-fe-test-tooling-design.md`).
- Repo was just initialized (`git init`) with one root commit (`chore: initial commit`) containing the full pre-existing codebase. Each task below ends with its own commit — stage only the files that task created/modified, never a blanket `git add -A`.
- Backend (NestJS) is expected reachable at `http://localhost:3000` (`VITE_API_BASE_URL` in `.env`) and frontend dev server at `http://localhost:5173` for the E2E task — both were confirmed running during spec research.

---

### Task 1: Install test dependencies

**Files:**
- Modify: `package.json` (devDependencies — written by `pnpm add`, do not hand-edit)

**Interfaces:**
- Produces: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `msw`, `@playwright/test` available in `node_modules` for every later task.

- [ ] **Step 1: Install unit/component + MSW + Playwright packages as dev dependencies**

Run:
```bash
pnpm add -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event msw @playwright/test
```
Expected: command exits 0, `package.json` `devDependencies` now includes all 7 packages (`git diff package.json` to confirm).

- [ ] **Step 2: Install the Chromium browser binary for Playwright**

Run:
```bash
pnpm exec playwright install chromium
```
Expected: output ends with something like `Chromium ... downloaded to ...` (or `is already installed` if cached). Exit code 0.

- [ ] **Step 3: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore: add vitest, testing-library, msw, and playwright dev dependencies"
```

---

### Task 2: Wire Vitest into the existing Vite config + first smoke test

**Files:**
- Modify: `vite.config.ts`
- Modify: `package.json` (add `test` and `test:watch` scripts)
- Create: `src/test/setup.ts`
- Create: `src/lib/utils.test.ts`

**Interfaces:**
- Consumes: `cn` from `src/lib/utils.ts` (`export function cn(...inputs: ClassValue[]): string`).
- Produces: `src/test/setup.ts` as the Vitest `setupFiles` entry — Task 3 will extend this same file with MSW lifecycle hooks. `pnpm test` / `pnpm test:watch` scripts other tasks will reuse.

- [ ] **Step 1: Add the Vitest config block to `vite.config.ts`**

Replace the full contents of `vite.config.ts` with:

```ts
/// <reference types="vitest/config" />
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
```

- [ ] **Step 2: Create the Vitest setup file**

Create `src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest'
```

- [ ] **Step 3: Add `test` and `test:watch` scripts to `package.json`**

In the `"scripts"` object of `package.json`, add (keep existing scripts as-is):

```json
    "test": "vitest run",
    "test:watch": "vitest",
```

- [ ] **Step 4: Write the smoke test for `cn()`**

Create `src/lib/utils.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  it('resolves conflicting Tailwind classes, keeping the last one', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4')
  })

  it('drops falsy values', () => {
    expect(cn('block', false, undefined, null, 'text-sm')).toBe('block text-sm')
  })
})
```

- [ ] **Step 5: Run the test suite and verify it passes**

Run:
```bash
pnpm test
```
Expected: `Test Files  1 passed (1)`, `Tests  2 passed (2)`, exit code 0.

- [ ] **Step 6: Commit**

```bash
git add vite.config.ts package.json src/test/setup.ts src/lib/utils.test.ts
git commit -m "test: wire vitest into vite.config.ts and add a cn() smoke test"
```

---

### Task 3: MSW request mocking, wired into the shared axios instance

**Files:**
- Create: `src/test/msw/handlers.ts`
- Create: `src/test/msw/server.ts`
- Modify: `src/test/setup.ts` (append MSW lifecycle hooks)
- Create: `src/test/msw/server.test.ts`

**Interfaces:**
- Consumes: `api` (axios instance, `api.defaults.baseURL: string`) from `src/lib/axios.ts`; `src/test/setup.ts` from Task 2.
- Produces: `server` (a `SetupServerApi` from `msw/node`) exported from `src/test/msw/server.ts` — future feature tests import this to call `server.use(...)` and mock specific endpoints. `handlers` (empty `HttpHandler[]`) exported from `src/test/msw/handlers.ts` for shared/default mocks added later.

- [ ] **Step 1: Create the (initially empty) shared handlers list**

Create `src/test/msw/handlers.ts`:

```ts
import type { HttpHandler } from 'msw'

export const handlers: HttpHandler[] = []
```

- [ ] **Step 2: Create the MSW test server**

Create `src/test/msw/server.ts`:

```ts
import { setupServer } from 'msw/node'
import { handlers } from './handlers'

export const server = setupServer(...handlers)
```

- [ ] **Step 3: Wire the MSW server lifecycle into the Vitest setup file**

Replace the full contents of `src/test/setup.ts` with:

```ts
import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './msw/server'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
```

- [ ] **Step 4: Write a smoke test proving MSW intercepts requests made through the shared `api` axios instance**

Create `src/test/msw/server.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from './server'

describe('msw test server', () => {
  it('intercepts requests made through the shared axios instance', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/__msw_smoke_check`, () =>
        HttpResponse.json({ ok: true }),
      ),
    )

    const { data } = await api.get('/__msw_smoke_check')

    expect(data).toEqual({ ok: true })
  })
})
```

- [ ] **Step 5: Run the test suite and verify it passes**

Run:
```bash
pnpm test
```
Expected: `Test Files  2 passed (2)`, `Tests  3 passed (3)`, exit code 0.

- [ ] **Step 6: Commit**

```bash
git add src/test/msw/handlers.ts src/test/msw/server.ts src/test/setup.ts src/test/msw/server.test.ts
git commit -m "test: add MSW server wired into the shared axios instance"
```

---

### Task 4: Component test with React Testing Library + user-event

**Files:**
- Create: `src/components/ui/button.test.tsx`

**Interfaces:**
- Consumes: `Button` from `src/components/ui/button.tsx` (`React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }`).

- [ ] **Step 1: Write the component test**

Create `src/components/ui/button.test.tsx`:

```tsx
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from './button'

describe('Button', () => {
  it('renders its label and calls onClick when clicked', async () => {
    const handleClick = vi.fn()
    const user = userEvent.setup()
    render(<Button onClick={handleClick}>Save</Button>)

    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeInTheDocument()

    await user.click(button)

    expect(handleClick).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2: Run the test suite and verify it passes**

Run:
```bash
pnpm test
```
Expected: `Test Files  3 passed (3)`, `Tests  4 passed (4)`, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add src/components/ui/button.test.tsx
git commit -m "test: add Button component test with React Testing Library"
```

---

### Task 5: Playwright E2E smoke test

**Files:**
- Create: `playwright.config.ts`
- Create: `e2e/smoke.spec.ts`
- Modify: `package.json` (add `test:e2e` script)

**Interfaces:**
- Consumes: the `/gate` page (`src/pages/gate/index.tsx`) — label text `Mật khẩu truy cập`, submit button text `Tiếp tục` (exact strings currently in that file, verified during spec research).

- [ ] **Step 1: Create the Playwright config**

Create `playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 30_000,
  },
})
```

- [ ] **Step 2: Write the E2E smoke test**

Create `e2e/smoke.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

test('gate page renders the access password form', async ({ page }) => {
  await page.goto('/gate')

  await expect(page.getByLabel('Mật khẩu truy cập')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toBeVisible()
})
```

- [ ] **Step 3: Add the `test:e2e` script to `package.json`**

In the `"scripts"` object of `package.json`, add:

```json
    "test:e2e": "playwright test",
```

- [ ] **Step 4: Run the E2E test and verify it passes**

Make sure the backend is reachable at `http://localhost:3000` (`curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/health` should print `200`) — the page still renders without it (the `/auth/me` call just fails fast and stops the loading state), but running with the real backend up matches how the rest of the app has been manually verified so far.

Run:
```bash
pnpm test:e2e
```
Expected: `1 passed`, exit code 0. (First run may print a note if it starts the dev server itself via `webServer`; if a dev server is already running on port 5173, Playwright reuses it per `reuseExistingServer: true`.)

- [ ] **Step 5: Commit**

```bash
git add playwright.config.ts e2e/smoke.spec.ts package.json
git commit -m "test: add Playwright E2E smoke test for the gate page"
```

---

### Task 6: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Lint**

Run:
```bash
pnpm lint
```
Expected: exits 0, no new errors introduced by the files added in Tasks 1–5.

- [ ] **Step 2: Type-check + build**

Run:
```bash
pnpm build
```
Expected: exits 0 — confirms `tsc -b` type-checks the new test files under `src/` cleanly and `vite build` still succeeds.

- [ ] **Step 3: Full unit/component suite**

Run:
```bash
pnpm test
```
Expected: `Test Files  3 passed (3)`, `Tests  4 passed (4)`, exit code 0.

- [ ] **Step 4: Full E2E suite**

Run:
```bash
pnpm test:e2e
```
Expected: `1 passed`, exit code 0.
