# Project Progress

Last updated: 2026-08-07. Read this first when picking the project back up —
it says what's done, what's next, and the gotchas that aren't obvious from
the code alone.

## Where things stand

`master` is pushed to `origin` (`https://github.com/dotam2016/feedback-front.git`).
Feedback assignee management (Phase 2a) was built on branch
`worktree-feedback-assignee-management` in an isolated worktree via
Subagent-Driven Development — merge it per `superpowers:finishing-a-development-branch`
if not already done. Current baseline on that branch: **14 test files / 56
tests passing**, `pnpm build` clean, `pnpm lint` 0 errors / 3 pre-existing
warnings (`TableData.tsx`, `badge.tsx`, `button.tsx` — all
`react-hooks`/`react-refresh` warnings judged acceptable, not new).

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
6. **Feedback detail, assignee management (Phase 2a)**
   (`2026-08-07-feedback-assignee-management*`) — a "Người phụ trách" section
   on `/feedbacks/:feedbackId`, independent of Phase 1's edit toggle. Any
   role that can view the feedback sees resolved assignee names (via the new
   `GET /users/lookup`, item 8 below); Reviewer gets an edit control
   (checkbox list matching the create page's pattern, Save/Cancel) that
   diffs the selection against current assignees and fires sequenced
   `POST`/`DELETE /feedbacks/:id/assignees` calls. Built via
   `superpowers:subagent-driven-development` — implementer/reviewer subagent
   pairs per task, all clean on first pass or with only Minor findings. The
   final whole-branch review caught one cross-task Critical (editing the
   main form wiped the cached `assignees` field, crashing the new section —
   see `docs/backend-followups.md` item 9 for the root cause and the fix);
   that fix round is recorded in the git history between commits `b4f836d`
   and `3c735f3`. Manually verified end-to-end with Playwright against the
   real local backend as both Reviewer and Developer.

## Backend gaps discovered (see `docs/backend-followups.md`)

Status as of 2026-08-07 (re-verified against live backend + read backend
source at `E:/github/project-feedback/backend`):

- ✅ Item 1 (`mustChangePassword` not enforced) — fixed, `MustChangePasswordGuard` in place.
- ✅ Item 2 (no full self-profile endpoint) — fixed, `GET /users/me` now returns full profile.
- Item 3 (Swagger schemas empty) — still open, cosmetic/non-blocking.
- ✅ Item 4 (CORS multi-origin header bug) — fixed, preflight echoes matched origin.
- ✅ Item 5 (no assignee visibility) — fixed, `assignees[]` now embedded in `GET /feedbacks` / `GET /feedbacks/{id}`.
- ✅ Item 6 (no attachment read path) — fixed, `attachments[]` now embedded in `GET /feedbacks/{id}/comments`, plus `GET /feedbacks/{id}/attachments` now exists.
- ✅ Item 7 (regression from the item-6 fix) — `GET /feedbacks/{id}/comments`
  (and create/update) were throwing 500 whenever a comment had a non-empty
  `attachments[]`, because `Attachment.sizeBytes` is a Prisma `BigInt` and
  wasn't converted to `Number` before JSON serialization. **Patched directly
  in the backend repo** (`E:/github/project-feedback/backend`,
  `comments.service.ts`) in this session — added a `serializeComment()`
  helper matching the pattern `attachments.service.ts` already used, plus a
  regression test. Full backend suite (32 suites / 242 tests) passes;
  verified end-to-end via curl round-trip. **Not yet committed in the
  backend repo** — flagged for the backend owner to review/commit. See item
  7 in `backend-followups.md` for full detail.
- ✅ Item 8 (new, found while brainstorming the assignee-management spec) —
  `GET /users` is reviewer-only, so a Developer viewer could never resolve
  `userId → name` (reviewer name, and soon assignee names) client-side.
  **Patched in the backend repo**: added `GET /users/lookup?ids=...`
  (any authenticated role, returns minimal `{id, name, role, avatarUrl}[]`
  only for the ids requested — not a full user-list leak). 247 backend
  tests pass; verified via curl for both roles. Not yet committed. FE will
  switch to this endpoint when building the assignee UI. See item 8 in
  `backend-followups.md`.

## What's likely next

Pick one and brainstorm a spec before coding (see `superpowers:brainstorming`):

- **Feedback detail, Phase 2b (comments):** Markdown editor, permalink +
  auto-scroll via `?commentId=`, paste-to-upload screenshots. Backend side is
  ready — `GET /feedbacks/{id}/comments` now embeds `attachments[]` (item 6,
  and the BigInt crash that briefly blocked it, item 7, are both fixed).
  Real-time updates via WebSocket are still fully unstarted. See
  `mr-feedback-webapp-plan-security-v3-final.md` in the repo root for the
  full original product spec these come from.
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
