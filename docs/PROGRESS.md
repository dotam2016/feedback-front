# Project Progress

Last updated: 2026-07-24. Read this first when picking the project back up —
it says what's done, what's next, and the gotchas that aren't obvious from
the code alone.

## Where things stand

`master` is pushed to `origin` (`https://github.com/dotam2016/feedback-front.git`,
first push — the remote was empty before). Working tree clean, no open
branches. Current baseline: **12 test files / 41 tests passing**, `pnpm lint`
0 errors / 3 pre-existing warnings (`TableData.tsx`, `badge.tsx`, `button.tsx`
— all `react-hooks`/`react-refresh` warnings judged acceptable, not new),
`pnpm build` clean.

## Features shipped (in order)

Each has a design spec (`docs/superpowers/specs/`) and implementation plan
(`docs/superpowers/plans/`) — read those for full detail, this is just the
index.

1. **Auth foundation** (`2026-07-22-auth-foundation*`) — App access gate
   (shared password), login, force-password-change, session via
   `GET /auth/me` + cookies, logout, route guards (`AuthGate`,
   `RequireFullAuth`). Built before git was initialized in this repo (see
   the progress ledger for that plan's unusual no-git execution notes).
2. **FE test tooling** (`2026-07-23-fe-test-tooling*`) — Vitest + RTL + MSW
   for unit/component tests, Playwright for E2E, jsdom polyfills for Radix
   (`hasPointerCapture`/`scrollIntoView`) in `src/test/setup.ts`.
3. **Feedback list page** (`2026-07-23-feedback-list-page*`) — `/feedbacks`
   with URL-synced status/priority filters, table (`TableData` +
   `columns.tsx`), client-side pagination.
4. **Feedback create page** (`2026-07-23-feedback-create-page*`) —
   `/feedbacks/new`, Reviewer-only. Handles the 3-level create flow
   (existing/new repository → existing/new issue → feedback fields) via a
   discriminated-union input type and a sequenced mutation
   (`useCreateFeedbackMutation`).
5. **Feedback detail page, Phase 1** (`2026-07-24-feedback-detail-page*`) —
   `/feedbacks/:feedbackId`. View + edit (title/description/status/priority).
   Reviewer edits everything; Developer only edits `status`, gated by
   `GET /settings/permissions`'s `allowDeveloperUpdateStatus` (whether the
   developer is actually *assigned* is left entirely to the backend's `403`
   — see gap below). **Explicitly out of scope for Phase 1:** comments,
   assignee management UI, attachments, real-time updates — these need their
   own spec/plan when picked up.

## Backend gaps discovered (not FE's to fix — see `docs/backend-followups.md`)

- `mustChangePassword` not enforced server-side (security — item 1).
- No `GET /users/me` / minimal `GET /auth/me` payload (item 2).
- Swagger response schemas mostly empty, had to curl real endpoints to learn
  shapes (item 3).
- `CORS_ORIGIN` with multiple values gets joined into one invalid
  `Access-Control-Allow-Origin` header instead of echoing the matched origin
  (item 4) — breaks real-browser requests (not caught by `curl`).
- **New:** `GET /feedbacks` / `GET /feedbacks/{id}` don't return assignee
  info, and there's no `GET /feedbacks/{id}/assignees` — FE cannot currently
  know who's assigned to a feedback (item 5). This is *why* assignee UI is
  deferred past Phase 1 of the detail page.

## What's likely next

Pick one and brainstorm a spec before coding (see `superpowers:brainstorming`):

- **Feedback detail, Phase 2+:** comments (Markdown editor, permalink +
  auto-scroll via `?commentId=`, paste-to-upload screenshots), assignee
  management UI (blocked until the backend gap above is fixed — flag this to
  whoever owns the backend), real-time updates via WebSocket. See
  `mr-feedback-webapp-plan-security-v3-final.md` in the repo root for the
  full original product spec these all come from.
- **Dashboard** (`src/pages/dashboard/index.tsx`) is still the placeholder
  greeting from the auth-foundation plan ("Xin chào, {name}" + role) — no
  real content yet.
- Repository/issue management pages were explicitly scoped out of the create
  page — still don't exist if they turn out to be needed.

## Environment gotchas for next session

- **`.env` is gitignored.** A fresh `git worktree add` checkout won't have
  it — copy it from the main worktree (`VITE_API_BASE_URL=http://localhost:3000`)
  or MSW's handler-matching silently breaks (`api.defaults.baseURL` ends up
  `undefined`, so registered mock URLs never match real request URLs — all
  tests fail with "intercepted a request without a matching request
  handler").
- Worktrees live at `.claude/worktrees/<name>` (now gitignored). The
  `EnterWorktree` tool defaults to that same path but is gated to only fire
  when the user or CLAUDE.md explicitly say "worktree" — absent that, create
  worktrees manually with `git worktree add .claude/worktrees/<name> -b
  worktree-<name>`, then `pnpm install` inside (fresh worktree, no shared
  `node_modules`).
- When done with a worktree: `pnpm dev` processes started inside it must be
  killed *before* `git worktree remove` — otherwise the directory can't be
  deleted (`Device or resource busy` on Windows) because the running Vite
  process still holds a handle on it. Also make sure your own shell isn't
  still `cd`'d into the worktree path when removing it.
- Real accounts for manual verification against the local backend:
  `HV0035` / `Hivelab123@` (reviewer — **never change this password**) and
  `plan-verify-dev` / `NewTestPass123` (developer). Manual verification
  scripts should be thrown away after use (not committed) since they mutate
  real dev-DB data and there's no cleanup/delete API for repositories,
  issues, or feedbacks.
