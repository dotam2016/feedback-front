# Feedback Detail — Assignee Management (Phase 2a) — Design

## Mục tiêu

Thêm UI xem + quản lý assignee (developer được gán xử lý 1 feedback) vào
trang `/feedbacks/:feedbackId`, tách khỏi phần "Chỉnh sửa" hiện có (title/
description/status/priority — Phase 1).

Đây là **Phase 2a** — mảng đầu trong 2 mảng độc lập bị BE gap chặn ở Phase 1
(`docs/superpowers/specs/2026-07-24-feedback-detail-page-design.md`, mục
"Ngoài phạm vi"). Mảng thứ 2 (comment Markdown + permalink + paste-upload
ảnh) sẽ có spec riêng sau, vì đủ lớn để tách biệt review/implement.

## Bối cảnh — các gap backend chặn tính năng này đã được xử lý

Đã verify lại bằng curl + đọc code BE (`E:/github/project-feedback/backend`)
ngày 2026-08-07 — xem `docs/backend-followups.md` mục 5 và 8:

- **Mục 5 (đã fix ở BE, không cần FE làm gì thêm):** `GET /feedbacks` và
  `GET /feedbacks/{id}` giờ trả kèm `assignees: [{feedbackId, developerId,
  createdAt}]` ngay trong response feedback — không cần gọi thêm request
  nào để biết ai đang được assign.
- **Mục 8 (gap mới phát hiện lúc brainstorm spec này, đã tự vá ở BE):**
  `GET /users` (dùng để resolve `userId → name`) chỉ cho phép role
  `reviewer` gọi — Developer xem feedback sẽ không resolve được tên assignee
  (kể cả tên chính họ). Đã thêm `GET /users/lookup?ids=id1,id2,...` (mọi
  role đã login gọi được, trả tối thiểu `{id, name, role, avatarUrl}[]` chỉ
  cho các id được yêu cầu — không phải full user list) để giải quyết. Thay
  đổi BE này **chưa commit**, chờ chủ repo backend review.

Cả 2 thay đổi BE trên đã verify bằng test (backend: 247 test pass) + curl
thật, dọn dữ liệu test sau khi verify.

## Phạm vi

**Trong phạm vi:**
- Xem danh sách developer đang được assign vào feedback (tên, resolve qua
  `GET /users/lookup`) — hiển thị cho **cả Reviewer và Developer** (bất kỳ
  role nào đã có quyền xem feedback).
- Sửa (gán/gỡ developer) qua nút "Chỉnh sửa" riêng, **chỉ Reviewer** thấy
  nút này (đúng theo backend: `POST/DELETE .../assignees` có
  `@Roles('reviewer')`).
- Checkbox list chọn developer, tái dùng đúng UI pattern đã có ở trang tạo
  feedback (`src/pages/feedback-create/index.tsx`).

**Ngoài phạm vi:**
- Comment, Markdown, permalink, paste-upload ảnh (spec riêng sau).
- Real-time cập nhật qua WebSocket khi người khác thay đổi assignee.
- UI thông báo (notification) khi được assign — backend đã tự gửi
  notification, không phải việc của spec này.

## Dữ liệu & Types

`src/types/feedback.ts` — thêm field vào `Feedback`:

```ts
export interface Feedback {
  // ... các field hiện có, không đổi
  assignees: { feedbackId: string; developerId: string; createdAt: string }[]
}
```

`src/types/user.ts` — thêm type mới cho response của `/users/lookup` (khác
`User` hiện có — không có `username`/`email`/`accountStatus`/
`mustChangePassword`/`createdAt`):

```ts
export interface UserLookup {
  id: string
  name: string
  role: UserRole
  avatarUrl: string | null
}
```

## Backend endpoints dùng (đều đã tồn tại, đã verify)

- `POST /feedbacks/:id/assignees` — body `{ developerId: string }`, trả
  `{ success: true }`. Reviewer-only (403 nếu role khác).
- `DELETE /feedbacks/:id/assignees/:developerId` — trả `{ success: true }`.
  Reviewer-only.
- `GET /users/lookup?ids=id1,id2,...` (mới) — trả `UserLookup[]`, mọi role
  đã login gọi được.
- `GET /users` (hiện có, không đổi) — vẫn reviewer-only, dùng để lấy
  full danh sách developer active cho checkbox list lúc edit (đúng vì chỉ
  Reviewer mới thấy nút "Chỉnh sửa" nên chỉ Reviewer mới gọi query này).

## Cấu trúc file

```
src/types/feedback.ts               # SỬA: thêm field assignees
src/types/user.ts                   # SỬA: thêm type UserLookup
src/services/feedback.service.ts    # SỬA: thêm assignDeveloper(), unassignDeveloper()
src/services/user.service.ts        # SỬA: thêm lookup(ids)
src/hooks/useFeedbacks.ts           # SỬA: thêm useUpdateFeedbackAssigneesMutation()
src/hooks/useUsers.ts               # SỬA: thêm useUsersLookupQuery(ids)
src/pages/feedback-detail/
  index.tsx                         # SỬA: render <AssigneeSection />
  assignee-section.tsx              # MỚI
```

`AssigneeSection` tách thành component riêng (không inline vào `index.tsx`)
vì `index.tsx` đã ~300 dòng ở Phase 1 và sẽ phình thêm ở Phase 2b (comment)
— giữ mỗi file một trách nhiệm rõ ràng, dễ test độc lập.

## Services

```ts
// feedback.service.ts
async assignDeveloper(feedbackId: string, developerId: string): Promise<void> {
  await api.post(`/feedbacks/${feedbackId}/assignees`, { developerId })
}
async unassignDeveloper(feedbackId: string, developerId: string): Promise<void> {
  await api.delete(`/feedbacks/${feedbackId}/assignees/${developerId}`)
}

// user.service.ts
async lookup(ids: string[]): Promise<UserLookup[]> {
  const { data } = await api.get<UserLookup[]>('/users/lookup', {
    params: { ids: ids.join(',') },
  })
  return data
}
```

## Hooks

```ts
// useFeedbacks.ts
export function useUpdateFeedbackAssigneesMutation(feedbackId: string) {
  const queryClient = useQueryClient()
  return useMutation<void, ApiErrorBody, { toAdd: string[]; toRemove: string[] }>({
    mutationFn: async ({ toAdd, toRemove }) => {
      for (const developerId of toRemove) {
        await feedbackService.unassignDeveloper(feedbackId, developerId)
      }
      for (const developerId of toAdd) {
        await feedbackService.assignDeveloper(feedbackId, developerId)
      }
    },
    onSettled: () => {
      // Luôn refetch dù thành công hay lỗi 1 phần — để UI phản ánh đúng
      // trạng thái thật trên server, không giữ selection cũ trong đầu.
      queryClient.invalidateQueries({ queryKey: ['feedbacks', feedbackId] })
    },
  })
}

// useUsers.ts
export function useUsersLookupQuery(ids: string[]) {
  const sortedIds = [...ids].sort()
  return useQuery<UserLookup[], ApiErrorBody>({
    queryKey: ['users', 'lookup', sortedIds],
    queryFn: () => userService.lookup(sortedIds),
    enabled: sortedIds.length > 0,
  })
}
```

Thứ tự remove-trước-add trong `mutationFn` chỉ để nhất quán, không có ý
nghĩa nghiệp vụ đặc biệt (không có giới hạn số lượng assignee).

## UI — `AssigneeSection`

Props: `feedbackId: string`, `assignees: Feedback['assignees']`,
`canManage: boolean` (= `role === 'reviewer'`, tính ở `index.tsx` theo
`useMeQuery()`, truyền xuống).

**Chế độ xem (mặc định):**
- Label "Người phụ trách".
- `useUsersLookupQuery(assignees.map(a => a.developerId))`:
  - `isPending` (và có id để load) → text nhỏ "Đang tải...".
  - `isError` → text nhỏ "Không tải được danh sách.".
  - Thành công → danh sách tên (mỗi tên có thể là 1 `Badge` hoặc đơn giản
    join bằng dấu phẩy — theo `Badge variant="secondary"` cho nhất quán
    với style status/priority đã có).
  - `assignees.length === 0` → "Chưa gán ai." (không gọi query, vì
    `enabled: false` khi mảng id rỗng).
- Nút "Chỉnh sửa" (chỉ khi `canManage`), độc lập với nút "Chỉnh sửa" của
  Phase 1.

**Chế độ sửa** (chỉ Reviewer vào được, vì nút chỉ hiện khi `canManage`):
- `useUsersQuery()` (giống trang tạo), lọc
  `role === 'developer' && accountStatus === 'active'`.
- Checkbox list y hệt trang tạo feedback (mỗi dòng: `Checkbox` + `Label`
  tên developer).
- State `selectedIds: string[]`, khởi tạo từ `assignees.map(a =>
  a.developerId)` khi bắt đầu edit.
- Không có developer active nào → "Không có developer nào." (tái dùng
  message trang tạo).
- Nút "Lưu": diff `selectedIds` so với `assignees` hiện tại →
  `toAdd`/`toRemove` → gọi `useUpdateFeedbackAssigneesMutation`.
  - Thành công → thoát chế độ sửa.
  - Lỗi → hiện `text-destructive` inline, **không thoát** chế độ sửa (như
    lỗi submit ở Phase 1) — do `onSettled` đã refetch, `assignees` prop mới
    sẽ phản ánh đúng những gì đã áp dụng thành công trước khi lỗi; user có
    thể sửa lại `selectedIds` (qua checkbox) và Lưu lại.
- Nút "Huỷ": reset `selectedIds` về `assignees` hiện tại, thoát chế độ sửa,
  không gọi API.

## Testing / verification

- `feedback.service.test.ts`: thêm `describe('feedbackService.assignDeveloper'
  /'unassignDeveloper')` qua MSW.
- `user.service.test.ts`: thêm `describe('userService.lookup')` qua MSW.
- `src/pages/feedback-detail/assignee-section.test.tsx` (mới), MSW mock
  `/users/lookup`, `/feedbacks/:id/assignees` (POST/DELETE):
  - Reviewer và Developer đều thấy đúng tên assignee ở chế độ xem.
  - `assignees` rỗng → "Chưa gán ai.", không gọi `/users/lookup`.
  - Chỉ Reviewer thấy nút "Chỉnh sửa" của mục này.
  - Reviewer tick/untick developer rồi Lưu → đúng số lần gọi POST/DELETE
    với đúng `developerId`, thoát chế độ sửa, danh sách tên cập nhật.
  - Giả lập 1 trong các lệnh gọi POST/DELETE lỗi (ví dụ lệnh thứ 2/3) → hiện
    lỗi inline, **vẫn ở chế độ sửa**.
  - Huỷ → không gọi API nào, `selectedIds` reset đúng.
- `pnpm build` đảm bảo type-check qua (đặc biệt field `assignees` mới trên
  `Feedback`, và type `UserLookup`).
- Không thêm Playwright E2E mới (cùng lý do các spec trước — tránh tạo/sửa
  dữ liệu rác qua E2E tự động); có thể verify thủ công bằng script tạm thời
  (không commit) với `HV0035` / `plan-verify-dev`.
