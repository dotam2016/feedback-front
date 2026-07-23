# Feedback List Page — Design

## Mục tiêu

Xây trang `/feedbacks` (bước tiếp theo trong checklist của
`mr-feedback-webapp-plan-security-v3-final.md`, sau khi Auth Foundation đã
xong): bảng liệt kê feedback lấy từ backend NestJS thật, có filter
status/priority gắn vào URL query string để reload trang không mất filter.

## Phạm vi

**Trong phạm vi:**
- Trang `/feedbacks`: bảng feedback + filter status + filter priority, đồng
  bộ 2 filter này vào URL.
- Route placeholder `/feedbacks/:id` — trang "Coming soon" đơn giản, để row
  trong bảng có thể click ngay mà không bị 404.
- Thêm mục nav "Feedbacks" vào sidebar (`AppLayout.tsx`).

**Ngoài phạm vi (để dành task khác):**
- Search full-text theo title/description — API `GET /feedbacks` hiện chỉ
  hỗ trợ query param `status` và `priority`, chưa có `q`/search. Khi BE bổ
  sung, sẽ làm tiếp (ghi chú tương tự các gap khác trong
  `docs/backend-followups.md`).
- Trang feedback detail thật, nút tạo feedback mới (`/feedbacks/new`).
- Cột Repository (cần join thêm `issue.repoId → GET /repositories`) — có
  thể thêm sau nếu cần, không thuộc bản đầu tiên.

## Dữ liệu thật (đã verify bằng curl vào backend local)

`GET /feedbacks` (query: `status?`, `priority?`) trả về:

```json
[{
  "id": "uuid",
  "issueId": "uuid",
  "reviewerId": "uuid",
  "title": "string",
  "description": "string",
  "status": "open | in_progress | resolved | closed",
  "priority": "low | medium | high | urgent",
  "createdAt": "ISO string",
  "updatedAt": "ISO string",
  "closedAt": "ISO string | null"
}]
```

`GET /issues` (không có query filter, trả full list) trả về:

```json
[{
  "id": "uuid",
  "repoId": "uuid",
  "issueUrl": "string",
  "issueTitle": "string",
  "issueIid": "string",
  "issueCreatedAt": "ISO string | null",
  "issueStatus": "string",
  "createdAt": "ISO string",
  "updatedAt": "ISO string"
}]
```

Không có endpoint join sẵn feedback→issue, nên FE tự map `issueId` sang
`issueTitle` bằng cách fetch `GET /issues` một lần (cache qua React Query)
và tra cứu bằng `Map<string, Issue>`.

## Cấu trúc file

Theo đúng convention hiện có của repo (`services/` cho gọi API,
`types/` cho type, `hooks/` cho React Query wrapper, mỗi page tự chứa file
phụ trợ của nó trong folder riêng — xem `pages/login/login-form-schema.ts`,
`pages/gate/gate-form-schema.ts`):

```
src/types/feedback.ts          # Feedback, FeedbackStatus, FeedbackPriority
src/types/issue.ts             # Issue
src/services/feedback.service.ts   # feedbackService.list({status?, priority?})
src/services/issue.service.ts      # issueService.list()
src/hooks/useFeedbacks.ts      # useFeedbacksQuery(filters), useIssuesQuery()
src/pages/feedbacks/
  index.tsx                    # FeedbacksPage: đọc/ghi URL filter, render filter UI + table + pagination
  columns.tsx                  # định nghĩa cột @tanstack/react-table cho bảng feedback (badge renderer, format date...)
src/pages/feedback-detail/
  index.tsx                    # placeholder "Coming soon" + nút quay lại /feedbacks
```

**Quy ước cho các trang list sau này (users, issues...):** file định nghĩa
cột bảng luôn là `columns.tsx` nằm trong folder của chính page đó
(`src/pages/<page>/columns.tsx`), không đặt trong `src/components/`.

## URL state

- Dùng `useSearchParams` (react-router-dom) trực tiếp trong `FeedbacksPage`,
  đọc 2 param `status` và `priority`.
- Đổi filter (chọn Select) → cập nhật URL qua `setSearchParams` → giá trị
  đọc từ URL truyền thẳng vào `useFeedbacksQuery({ status, priority })` làm
  query key, React Query tự refetch.
- Reload trang (F5) → filter đọc lại từ URL → giữ nguyên state, không mất.
- Giá trị "Tất cả" (bỏ filter) ứng với việc **không có** param đó trong URL
  (không set `status=all`), giữ URL sạch.

## UI

- Bảng dựng bằng `@tanstack/react-table` (`columns.tsx`) + shadcn `Table`
  component có sẵn (`components/ui/table.tsx`).
- Cột: **Title, Status (badge), Priority (badge), Issue (issueTitle),
  Created (format bằng date-fns)**.
- Badge variant:
  - status: `open` = outline, `in_progress` = secondary, `resolved` =
    default, `closed` = outline (muted text).
  - priority: `low`/`medium` = secondary, `high` = default, `urgent` =
    destructive.
- Filter: 2 `Select` (status, priority) phía trên bảng, option đầu là "Tất
  cả".
- Phân trang client-side dùng `PAGE_SIZE_OPTIONS` (10/20/50) đã có sẵn ở
  `constants/constant.tsx` — vì API không hỗ trợ pagination, trả full mảng
  đã filter theo status/priority.
- Empty state: "Không có feedback nào phù hợp." khi mảng rỗng.
- Loading state: skeleton/placeholder rows trong lúc `isPending`.
- Error state: hiển thị `error.message` (mảng string từ `ApiErrorBody`,
  join lại) trong một khối cảnh báo phía trên bảng.
- Click row (trừ khi click vào phần tử tương tác khác trong tương lai) →
  `navigate(PATHS.feedbackDetail(feedback.id))`.

## Routing

- `PATHS.feedbacks = '/feedbacks'`
- `PATHS.feedbackDetail = (id: string) => \`/feedbacks/${id}\``
- Đăng ký cả 2 route trong `routes/index.tsx`, dưới `RequireFullAuth` +
  `AppLayout` (cùng nhánh với `dashboard`).
- `AppLayout.tsx`: thêm vào mảng `navItems` một entry `{ to: PATHS.feedbacks,
  label: 'Feedbacks', icon: <icon phù hợp từ lucide-react>, end: false }`
  (dùng `end: false` vì cần active cho cả `/feedbacks/:id`).

## Quyền truy cập

- Reviewer: thấy tất cả feedback (BE tự trả full theo role, FE không cần tự
  lọc thêm).
- Developer: BE tự trả feedback được assign cho user hiện tại (đã verify:
  gọi `GET /feedbacks` bằng tài khoản developer trả về mảng rỗng vì chưa có
  gì được assign) — FE không cần tự phân quyền, chỉ hiển thị đúng những gì
  API trả về.
- Trang `/feedbacks` nằm trong `RequireFullAuth`, không cần thêm role check
  ở FE.

## Testing / verification

- Không có sẵn test runner tự động cho FE trong repo hiện tại (chưa thấy
  vitest/jest config) — verify bằng chạy `pnpm dev` + Playwright thủ công
  (giống cách Auth Foundation plan đã làm ở
  `docs/superpowers/plans/2026-07-22-auth-foundation-progress.md`):
  login bằng `HV0035`/`Hivelab123@` (reviewer, đã có 1 feedback thật trong
  DB), kiểm tra bảng hiện đúng dữ liệu, đổi filter status/priority → URL đổi
  theo, F5 giữ filter, click row → sang `/feedbacks/:id` không lỗi.
- `pnpm build` / `tsc` để đảm bảo không lỗi type.
