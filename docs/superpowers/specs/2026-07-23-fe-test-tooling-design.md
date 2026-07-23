# FE Test Tooling — Design

## Mục tiêu

Repo hiện chưa có test runner nào (không có vitest/jest/playwright config).
Trước khi làm tiếp các trang list (feedback, users...), cần dựng sẵn bộ
công cụ test cho FE để có thể viết test song song với feature.

## Packages

- **Unit/component:** `vitest`, `jsdom`, `@testing-library/react`,
  `@testing-library/jest-dom`, `@testing-library/user-event`, `msw`.
- **E2E:** `@playwright/test`.

Lý do chọn: `vitest` dùng chung engine với Vite đã có sẵn trong repo (không
cần transform riêng như Jest). `msw` mock API ở tầng network (intercept
`axios` calls) nên không cần mock thủ công từng service. `@playwright/test`
vì team đã dùng Playwright thủ công để verify Auth Foundation
(`docs/superpowers/plans/2026-07-22-auth-foundation-progress.md`), giờ viết
lại thành script tự động.

## Config

- Thêm field `test` trực tiếp vào `vite.config.ts` hiện có (dùng
  `/// <reference types="vitest/config" />` ở đầu file) thay vì tạo
  `vitest.config.ts` riêng — tránh khai báo trùng alias `@` và plugin
  react/tailwind đã cấu hình sẵn. `environment: 'jsdom'`,
  `setupFiles: ['./src/test/setup.ts']`.
- `src/test/setup.ts`: import `@testing-library/jest-dom`, khởi động MSW
  server (`beforeAll` listen, `afterEach` resetHandlers, `afterAll` close).
- `src/test/msw/handlers.ts`: handler mock dùng chung cho các endpoint hay
  test (feedbacks, issues...), có thể override theo từng test bằng
  `server.use(...)`.
- `src/test/msw/server.ts`: tạo `setupServer(...handlers)`.
- `playwright.config.ts` ở root + folder `e2e/` (tách khỏi `src`, vì E2E
  spec không gắn với 1 page cụ thể như unit/component test).

## Quy ước vị trí test

- Unit/component test: co-locate `*.test.ts(x)` ngay cạnh file nguồn (khớp
  quy ước co-location đã chọn cho `columns.tsx` của các trang list), ví dụ
  `src/lib/utils.test.ts`, `src/components/ui/button.test.tsx`.
- E2E: `e2e/*.spec.ts`.

## Scripts (`package.json`)

- `test`: `vitest run`
- `test:watch`: `vitest`
- `test:e2e`: `playwright test`

## Ngoài phạm vi

- CI (GitHub Actions...) — repo chưa có `.github/workflows`, chưa yêu cầu
  set up CI, để dành task riêng khi cần.
- `eslint-plugin-testing-library` hay rule riêng cho test file — có thể
  thêm sau nếu thấy cần, không thêm ngay để tránh phức tạp hoá không cần
  thiết.

## Verify

- Viết 1-2 test smoke để chứng minh setup chạy thật (không chỉ config
  suông):
  - `src/lib/utils.test.ts`: test hàm `cn()`.
  - `src/components/ui/button.test.tsx`: render `<Button>`, assert text +
    một tương tác click cơ bản (dùng `user-event`).
  - `e2e/smoke.spec.ts`: mở `/gate`, assert có input password (không cần
    login thật, chỉ verify Playwright tự chạy được trình duyệt và trỏ đúng
    `VITE_APP_URL`/dev server).
- Chạy `pnpm test` và `pnpm test:e2e` (với `pnpm dev` đang chạy) để xác
  nhận cả 2 pass trước khi coi là hoàn thành.
