# Feedback Detail Page (Phase 1: xem + sửa) — Design

## Mục tiêu

Xây trang `/feedbacks/:feedbackId`, thay thế placeholder hiện tại
(`src/pages/feedback-detail/index.tsx`), để xem chi tiết 1 feedback và sửa
các field cốt lõi (title/description/status/priority) đúng theo quyền của
từng role.

Đây là **Phase 1** của một tính năng lớn hơn nhiều (comment qua lại với
Markdown + permalink + auto-scroll, quản lý assignee, đính kèm ảnh, cập nhật
real-time qua WebSocket — xem `mr-feedback-webapp-plan-security-v3-final.md`).
Các phase sau sẽ có spec riêng.

## Phạm vi

**Trong phạm vi:**
- Xem chi tiết feedback: title, description (plain text, chưa render
  Markdown), status, priority, issue liên quan (tên + link nếu có
  `issueUrl`), repository liên quan (tên), reviewer tạo feedback, thời gian
  tạo/cập nhật/đóng.
- Sửa feedback qua nút "Chỉnh sửa" → chuyển sang form có Save/Cancel (không
  inline-edit liên tục):
  - Reviewer: sửa được `title`, `description`, `status`, `priority`.
  - Developer: chỉ sửa được `status`, và chỉ khi được phép theo
    `GET /settings/permissions` (`allowDeveloperUpdateStatus`); việc có thực
    sự được **assign** vào feedback này hay không thì FE không kiểm tra được
    (xem mục "Giới hạn backend" bên dưới) — dựa hoàn toàn vào backend trả
    `403` nếu không hợp lệ.
- Xử lý 2 trạng thái lỗi khi tải feedback: `403` (không có quyền xem) và
  `404`/khác (không tìm thấy / lỗi chung), mỗi loại có message riêng.

**Ngoài phạm vi (để phase sau):**
- Comment (list/tạo/sửa/xoá), Markdown editor, permalink + auto-scroll khi
  mở link kèm `commentId`.
- Quản lý assignee (gán/gỡ developer) — kể cả hiển thị *ai đang được assign*,
  vì backend hiện không có cách nào trả về danh sách đó (xem dưới).
- Đính kèm ảnh (paste/upload).
- Cập nhật real-time qua WebSocket.

## Giới hạn backend đã phát hiện (không phải việc FE tự sửa được)

Đã verify bằng curl vào backend local:
- `GET /feedbacks/{id}` và `GET /feedbacks` **không** trả về danh sách
  assignee của feedback (không có field `assignees`/`assigneeIds` trong
  response).
- Không có endpoint `GET /feedbacks/{id}/assignees` — chỉ có
  `POST /feedbacks/{id}/assignees` (gán) và
  `DELETE /feedbacks/{id}/assignees/{developerId}` (gỡ).

→ FE hiện tại **không có cách nào biết ai đang được assign vào 1 feedback**.
Đây là lý do UI quản lý assignee bị đẩy sang phase sau — không có gì để hiện
ngoài 1 form gán mù (không biết trạng thái hiện tại). Ghi chú này nên được
thêm vào `docs/backend-followups.md` như 1 gap thật của backend.

## Dữ liệu thật (đã verify bằng curl vào backend local)

`GET /feedbacks/{id}` — trả về `Feedback` (giống hệt item của
`GET /feedbacks`, type đã có sẵn ở `src/types/feedback.ts`, không đổi).
Ví dụ thật:
```json
{"id":"55d4fb49-...","issueId":"e20c8e3b-...","reviewerId":"5746b487-...",
 "title":"...","description":null,"status":"open","priority":"medium",
 "createdAt":"...","updatedAt":"...","closedAt":null}
```

`PATCH /feedbacks/{id}` — request `UpdateFeedbackDto { title?, description?,
status?, priority? }` (không có `closedAt` — backend tự set khi status đổi
thành `closed`), trả về `Feedback` đã cập nhật, status 200.

`GET /feedbacks/{id}` khi developer không có quyền xem — trả `403`:
```json
{"message":"Bạn không có quyền truy cập feedback này.","error":"Forbidden","statusCode":403}
```
`message` ở đây là **string**, không phải array, nhưng
`src/lib/axios.ts` đã tự wrap thành `[message]` sẵn — không cần sửa gì.

`GET /issues/{id}` — trả về `Issue` (type đã có, đúng nullability đã fix ở
task trước), status 200.

`GET /repositories/{id}` — trả về `Repository` (type đã có), status 200.

`GET /settings/permissions` — không cần role Reviewer để gọi (chỉ `PATCH`
mới giới hạn Reviewer), trả về:
```json
{"id":"...","developerFeedbackVisibility":"assigned_only",
 "allowDeveloperViewDeveloperList":false,"allowDeveloperUpdateStatus":true,
 "updatedBy":"...","updatedAt":"..."}
```
`developerFeedbackVisibility` là 1 trong `'assigned_only' | 'same_project' |
'all_developers'`.

Reviewer name: dùng lại `useUsersQuery()` (đã có từ trang tạo feedback) để
map `reviewerId` → `name`, lọc client-side như cách trang tạo lọc
developer.

## Cấu trúc file

```
src/types/feedback.ts               # SỬA: thêm UpdateFeedbackPayload
src/types/permission-settings.ts    # PermissionSettings (mới)
src/services/feedback.service.ts    # SỬA: thêm getById(), update()
src/services/issue.service.ts       # SỬA: thêm getById()
src/services/repository.service.ts  # SỬA: thêm getById()
src/services/permission-settings.service.ts  # permissionSettingsService.get() (mới)
src/hooks/useFeedbacks.ts           # SỬA: thêm useFeedbackQuery(), useUpdateFeedbackMutation(), useIssueQuery()
src/hooks/useRepositories.ts        # SỬA: thêm useRepositoryQuery()
src/hooks/useSettings.ts            # usePermissionSettingsQuery() (mới)
src/pages/feedback-detail/
  index.tsx                         # SỬA: thay hẳn placeholder
  feedback-edit-form-schema.ts      # zod schema (mới)
```

`useIssueQuery(id)` được thêm vào `useFeedbacks.ts` (không tạo file
`useIssues.ts` riêng) vì `useIssuesQuery()` (list) đã sống ở đó từ trước —
giữ nguyên co-location đang có thay vì refactor không liên quan tới task
này.

## UI — `FeedbackDetailPage`

**State đọc (`useFeedbackQuery(feedbackId)`):**
- `isPending` → hiện `"Đang tải..."` (text đơn giản, cùng pattern
  `meQuery.isPending` ở trang tạo feedback — không dùng `Skeleton` component
  vì đây là 1 card đơn, không phải bảng nhiều dòng).
- `error?.statusCode === 403` → card riêng: "Bạn không có quyền truy cập
  feedback này." + nút quay lại `/feedbacks`, **không** render phần nào
  khác của trang (không lộ nội dung feedback khi không có quyền).
- `error?.statusCode === 404` (hoặc lỗi khác) → card "Không tìm thấy
  feedback." + nút quay lại.
- Thành công → render chi tiết.

**Chế độ xem (mặc định):**
- Header: title (text lớn), `Badge` status + `Badge` priority. `STATUS_BADGE_VARIANT`/
  `PRIORITY_BADGE_VARIANT` hiện khai (không export) trong
  `src/pages/feedbacks/columns.tsx` — thêm `export` vào 2 const đó và import
  sang trang detail, không copy trùng lặp.
- Info: issue (`issueTitle`, link ra `issueUrl` nếu có), repository
  (`name`), reviewer (`name` từ `useUsersQuery()`), ngày tạo/cập nhật, ngày
  đóng nếu `closedAt` khác `null`.
- Description: `whitespace-pre-wrap`, hoặc "Không có mô tả." nếu rỗng/null.
- Nút "Chỉnh sửa": hiện khi `role === 'reviewer'` HOẶC (`role ===
  'developer'` VÀ `permissionSettings.data?.allowDeveloperUpdateStatus ===
  true`).

**Chế độ sửa** (`react-hook-form` + `zod`, cùng pattern trang tạo):
- Reviewer: `title` (`Input`, bắt buộc), `description` (`Textarea`,
  optional), `status` (`Select`, 4 option `FEEDBACK_STATUS_LABEL`),
  `priority` (`Select`, 4 option `FEEDBACK_PRIORITY_LABEL`).
- Developer: chỉ hiện `status` (`Select`) — các field khác hiện lại dạng
  text read-only như chế độ xem, không nằm trong form.
- Submit:
  - Reviewer gửi `{ title, description, status, priority }` (giá trị hiện
    tại của form, giống hệt cách trang tạo build payload).
  - Developer gửi **chỉ** `{ status }` — không gửi field khác dù form không
    cho sửa, để không phụ thuộc vào việc backend có bỏ qua field thừa từ
    role không đủ quyền hay không.
  - Lỗi mutation (kể cả `403` do chưa được assign) hiện dưới dạng 1 dòng
    `text-destructive`, **không thoát** chế độ sửa (khác với `setError`
    dạng redirect ở trang tạo — ở đây user cần thử lại/Cancel thủ công).
  - Thành công: `invalidateQueries(['feedbacks', feedbackId])` +
    `invalidateQueries(['feedbacks'])` (để list cũng cập nhật khi quay lại),
    thoát chế độ sửa, hiện lại view mới.
- Nút "Huỷ": thoát chế độ sửa, reset form về giá trị hiện tại (không gọi
  API).

## Routing & quyền

Không cần sửa `routes/index.tsx` hay `paths.ts` — route
`feedbacks/:feedbackId` → `FeedbackDetailPage` đã đăng ký sẵn từ trước, và
`FeedbacksPage` đã có `onRowClick` điều hướng tới
`PATHS.feedbackDetail(feedback.id)`. Chỉ thay nội dung file
`src/pages/feedback-detail/index.tsx`.

Không cần redirect role ở cấp route (khác trang tạo) — trang detail cho cả
Reviewer và Developer xem, chỉ khác nhau ở quyền sửa field nào, đã xử lý
trong UI ở trên; quyền xem/không xem hoàn toàn do backend quyết định qua
`403`.

## Testing / verification

- Unit test service mới (`feedback.service.test.ts` thêm
  `describe('feedbackService.getById'/.update')`, tương tự cho
  `issue.service.test.ts`, `repository.service.test.ts`,
  `permission-settings.service.test.ts` mới) qua MSW, theo đúng pattern đã
  có.
- `src/pages/feedback-detail/index.test.tsx` (thay hẳn file cũ), MSW mock
  `/auth/me`, `/feedbacks/:id`, `/issues/:id`, `/repositories/:id`,
  `/settings/permissions`, `/users`:
  - Reviewer xem thành công, thấy đủ thông tin + nút "Chỉnh sửa".
  - Reviewer sửa title/description/status/priority, submit thành công →
    quay lại chế độ xem với dữ liệu mới.
  - Developer với `allowDeveloperUpdateStatus: true` thấy nút "Chỉnh sửa",
    chỉ sửa được `status`, submit chỉ gửi `{ status }`.
  - Developer với `allowDeveloperUpdateStatus: false` không thấy nút
    "Chỉnh sửa".
  - `403` khi tải feedback → hiện đúng message, không hiện phần chi tiết
    nào khác.
  - Lỗi `403` lúc submit (giả lập chưa được assign) → hiện lỗi inline,
    không thoát chế độ sửa.
- `pnpm build` đảm bảo type-check qua (đặc biệt payload 2 nhánh
  reviewer/developer khi submit).
- Không thêm Playwright E2E mới trong lần này (cùng lý do đã ghi ở spec
  trang tạo — tránh tạo/sửa dữ liệu rác qua E2E tự động); có thể verify thủ
  công bằng script Playwright tạm thời (không commit) với tài khoản
  `HV0035` / `plan-verify-dev` thật, giống cách đã làm ở trang tạo.
