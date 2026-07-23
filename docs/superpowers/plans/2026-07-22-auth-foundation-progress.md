# Progress Ledger — Auth Foundation plan

Plan: `docs/superpowers/plans/2026-07-22-auth-foundation.md`
Execution mode: subagent-driven-development, **no git repo** (user declined `git init` — see note below).

## Process note (no-git adaptation)

This project is not a git repository. The standard subagent-driven-development
flow (commit per task, `git diff`-based review packages) does not apply.
Adapted process:
- No commits. Implementers just create/modify/delete files per their task brief.
- Before dispatching each task's implementer, the controller records a
  timestamp marker; after the implementer reports DONE, `find <dirs> -newer <marker>`
  lists every touched file, used as the "files changed" check in place of
  `git diff --stat`.
- Task reviewers read the task brief + implementer report + directly Read the
  current contents of every file in the brief's Files list (no old/new diff
  available — files are mostly new; for modified files the reviewer compares
  current content against the brief's exact specified code).
- This ledger file (in `docs/`, not `.superpowers/sdd/`) is the durable
  progress record since there's no git-tracked workspace convention to rely on.

## Tasks

- [x] Task 1: Env config, axios client, and auth/account types & services (files: .env, .env.example, src/lib/axios.ts, src/services/auth.service.ts, src/services/account.service.ts, src/types/auth.ts; review: approved, no findings)
- [x] Task 2: Gate-hint store, auth query hooks, and route path constants (files: src/stores/auth.store.ts, src/routes/paths.ts, src/hooks/useAuth.ts; review: approved, no findings)
  - **Amendment (found during Task 4's manual browser verification):** `useMeQuery`'s `staleTime: 0` caused a real infinite-loop bug (unauthenticated visits hammered `GET /auth/me` at ~750-1500 req/s, confirmed via Playwright). Root cause (verified by reading `@tanstack/query-core@5.101.2` source directly): `retryOnMount` (default `true`), not `staleTime`/`refetchOnMount`, gates re-fetch for a query that has never held data. Fixed by replacing `staleTime: 0` with `retryOnMount: false` in `src/hooks/useAuth.ts`. Independently re-reviewed and approved (see task-4-bugfix-note.md in scratch workspace for full detail).
- [x] Task 3: Remove template demo pages and rewire the router (14 paths deleted, ckeditor5 removed, constant.tsx + routes/index.tsx updated; review: approved, no findings)
- [x] Task 4: Gate, Login, Force-password-change pages + route protection + logout wiring (files: src/pages/gate/*, src/pages/force-password-change/*, src/pages/login/index.tsx, src/routes/AuthGate.tsx, src/routes/RequireFullAuth.tsx, src/routes/index.tsx, src/layouts/AppLayout.tsx (surgical logout edit); code review: approved. Manual Playwright browser walkthrough (Step 11) run by controller against live backend: found+fixed a real infinite-loop bug in useMeQuery (see Task 2 amendment above), then full golden path verified end-to-end with screenshots — gate wrong/right password, login wrong/right creds, force-password-change validation errors, reload persistence. HV0035's real password confirmed untouched.)
- [x] Task 5: AppLayout rebrand, real user info, dashboard placeholder, full regression (files: src/layouts/AppLayout.tsx, src/pages/dashboard/index.tsx full rewrites; code review: approved, no findings. Controller ran full manual regression via Playwright using a disposable test account `plan-verify-dev` (created via POST /users, password changed to NewTestPass123 — a throwaway dev-only account, harmless to leave in the local DB, no delete endpoint exists in the API): login → force-password-change happy path → dashboard shows real name+role → reload falls back to role-only as documented → logout → direct /dashboard nav bounces to /gate → re-login as HV0035 confirms real account still untouched/still requires force-password-change. All screenshots clean, only expected 401 console errors.)

## Final whole-plan review (opus)

Ready to merge: **With fixes**. Cross-task composition (AuthGate/RequireFullAuth/per-page
gate-hint checks + the `useMeQuery` fix) verified coherent. Security posture (cookies-only,
single non-secret persisted flag, no hardcoded passwords, anti-enumeration) confirmed clean.

**Important finding — confirmed real via curl, NOT fixed here (backend-side, out of scope):**
The NestJS backend does **not** enforce `mustChangePassword` server-side. Verified directly:
logged in as `HV0035` (mustChangePassword:true, never completed), then called
`GET /feedbacks` and `GET /users` with that session — both returned **200 OK** with full data.
`/force-password-change` is a client-side UX nudge only, not a real security control; anyone
with a session (including one still on the default `Hivelab123@` password) can call the API
directly, bypassing the frontend redirect entirely. **User decision: acknowledge and defer —
needs a NestJS Guard checking `mustChangePassword` on protected routes, in the BE repo, not
this FE plan.**

**Minor findings — user decision: fix #2 only, accept the rest:**
- **Fixed:** `ROLE_LABEL` was duplicated verbatim in `AppLayout.tsx` and `dashboard/index.tsx`.
  Extracted to `src/constants/constant.tsx` as `ROLE_LABEL: Record<UserRole, string>` (typed
  against `UserRole` for exhaustiveness instead of `Record<string,string>`), both files now
  import it. Re-verified: `pnpm run build`/`pnpm run lint` clean, full golden-path Playwright
  walkthrough re-run clean after the change.
- Accepted as-is: `GATE_NOT_PASSED_MESSAGE` string match not independently curl-confirmed
  (degrades gracefully if wrong); already-authenticated users can still see `/gate`/`/login`
  forms instead of auto-redirecting (harmless UX polish, not required by plan);
  `AccountStatus` type exported but unused yet (forward-looking for a future plan).

## Plan status: ALL 5 TASKS COMPLETE, final review done, minor fix applied.

Disposable test account left in local dev DB (harmless, no delete-user API exists):
username `plan-verify-dev`, password `NewTestPass123`, role developer,
mustChangePassword now false.
