# Feedback Create Page — Design

## Mục tiêu

Xây trang `/feedbacks/new` để Reviewer tạo feedback mới. Vì tạo feedback cần
gắn với 1 issue (issue lại thuộc 1 repository), và backend không có endpoint
tạo gộp cả 3 cấp cùng lúc, trang này cover đủ cả 3: chọn/tạo repository →
chọn/tạo issue → nhập thông tin feedback, trong 1 form duy nhất.

## Phạm vi

**Trong phạm vi:**
- Trang `/feedbacks/new`, chỉ Reviewer truy cập được (redirect về `/feedbacks`
  nếu không phải Reviewer — backend cũng đã tự chặn 403, đây chỉ là UX tốt
  hơn ở FE).
- Nút "+ Tạo feedback" trên `/feedbacks`, chỉ hiện với Reviewer.
- Form: chọn issue có sẵn HOẶC tạo issue mới (tạo issue mới thì cần chọn
  repository có sẵn HOẶC tạo repository mới); title/description/priority/
  assignees cho feedback.
- Submit tuần tự: `POST /repositories` (nếu tạo mới) → `POST /issues` (nếu
  tạo mới) → `POST /feedbacks`. Không rollback nếu bước sau lỗi — repo/issue
  đã tạo ở bước trước vẫn giữ nguyên, dùng lại được (báo lỗi rõ ràng cho
  Reviewer biết bước nào fail).
- Sau khi tạo thành công: điều hướng về `/feedbacks`, list tự invalidate để
  hiện feedback mới.

**Ngoài phạm vi:**
- Sửa/xoá repository, issue.
- Trang quản lý riêng cho danh sách repository/issue.
- Real-time validate issue URL trỏ đúng GitLab thật.

## Dữ liệu thật (đã verify bằng curl vào backend local)

`POST /repositories` — request `CreateRepositoryDto { name (required),
gitlabProjectUrl?, description? }`, trả về `Repository` object (giống hệt
item của `GET /repositories`: `id, name, gitlabProjectUrl, description,
createdAt, updatedAt`), status 201.

`POST /issues` — request `CreateIssueDto { repoId (required), issueTitle
(required), issueUrl?, issueIid?, issueCreatedAt?, issueStatus? }`, trả về
`Issue` object, status 201. **Lưu ý:** khi không truyền `issueStatus`,
response trả `issueStatus: null` (verify thật bằng curl) — type `Issue` ở
`src/types/issue.ts` hiện đang khai `issueStatus: string` (không nullable),
**cần sửa lại thành `issueStatus: string | null`** cho đúng thực tế (không
ảnh hưởng code cũ vì `columns.tsx` hiện không dùng field này).

`POST /feedbacks` — request `CreateFeedbackDto { issueId (required), title
(required), description?, priority?, assigneeIds? }`, trả về `Feedback`
object giống `GET /feedbacks` item, status 201.

Lỗi validate (vd thiếu `title`) trả `400` với shape đã biết:
`{"message": ["title should not be empty", "title must be a string"],
"error": "Bad Request", "statusCode": 400}` — khớp với `ApiErrorBody` đã xử
lý sẵn trong `src/lib/axios.ts`, không cần thêm code xử lý lỗi mới.

`GET /users` — trả full list user (đã dùng qua `src/types/auth.ts`'s
`UserRole`/`AccountStatus`, chưa có type `User` riêng — tạo mới), field:
`id, username, email, name, role, accountStatus, avatarUrl,
mustChangePassword, createdAt`. Danh sách assignee chỉ lọc
`role === 'developer' && accountStatus === 'active'` ở phía FE (API không
có filter theo role).

Đã verify: Developer gọi `POST /repositories` (và tương tự cho issues/
feedbacks) bị backend chặn `403 Forbidden` — xác nhận không cần tự làm
thêm permission check phía BE, FE chỉ cần ẩn/chặn UI cho gọn.

## Cấu trúc file

```
src/types/repository.ts            # Repository (mới)
src/types/issue.ts                 # SỬA: issueStatus -> string | null
src/types/user.ts                  # User (mới, tái dùng UserRole/AccountStatus từ types/auth.ts)
src/services/repository.service.ts # repositoryService.list(), .create() (mới)
src/services/issue.service.ts      # SỬA: thêm issueService.create()
src/services/feedback.service.ts   # SỬA: thêm feedbackService.create()
src/services/user.service.ts       # userService.list() (mới)
src/hooks/useRepositories.ts       # useRepositoriesQuery() (mới)
src/hooks/useUsers.ts              # useUsersQuery() (mới)
src/hooks/useFeedbacks.ts          # SỬA: thêm useCreateFeedbackMutation()
src/pages/feedback-create/
  index.tsx                        # FeedbackCreatePage (mới)
  feedback-create-form-schema.ts   # zod schema (mới)
```

Theo đúng convention đã dùng: `services/` gọi API, `types/` cho type,
`hooks/` cho React Query wrapper, mỗi page tự chứa file phụ trợ trong folder
riêng (co-location) — không tạo file mới trong `src/components/`.

## Data flow tạo feedback (orchestration)

`useCreateFeedbackMutation()` trong `useFeedbacks.ts` nhận 1 input được model
bằng **discriminated union** để TypeScript tự đảm bảo không có state vô lý
(vd "issue mới" nhưng thiếu thông tin repo):

```ts
type NewRepositoryInput = {
  mode: 'new'
  name: string
  gitlabProjectUrl?: string
  description?: string
}
type ExistingRepositoryInput = { mode: 'existing'; repositoryId: string }
type RepositoryInput = NewRepositoryInput | ExistingRepositoryInput

type NewIssueInput = {
  mode: 'new'
  issueTitle: string
  issueUrl?: string
  issueIid?: string
  repository: RepositoryInput
}
type ExistingIssueInput = { mode: 'existing'; issueId: string }
type IssueInput = NewIssueInput | ExistingIssueInput

interface CreateFeedbackFlowInput {
  issue: IssueInput
  title: string
  description?: string
  priority: FeedbackPriority
  assigneeIds: string[]
}
```

`mutationFn` (async, không phải 1 API call đơn) xử lý tuần tự: nếu
`issue.mode === 'new'` thì trước tiên resolve `repositoryId` (tạo mới nếu
`repository.mode === 'new'`, dùng luôn `repositoryId` có sẵn nếu
`'existing'`), rồi `POST /issues`; sau đó luôn kết thúc bằng
`POST /feedbacks`. `onSuccess` invalidate query key `['feedbacks']`,
`['issues']`, `['repositories']`.

## UI — `FeedbackCreatePage`

Form dùng `react-hook-form` + `zod` (đúng pattern `login-form-schema.ts`,
`gate-form-schema.ts` đã có). Schema **phẳng** (không nested) khớp với các
field trên UI, dùng `.superRefine()` để validate có điều kiện theo 2 giá trị
radio (`issueMode`, `repoMode`); khi submit mới map sang
`CreateFeedbackFlowInput` (nested) ở component.

**Section 1 — Issue** (luôn hiện):
- `RadioGroup` 2 lựa chọn: "Issue có sẵn" / "Issue mới" (field `issueMode`).
- Nếu "có sẵn": 1 `Select` liệt kê toàn bộ issue từ `GET /issues`, label
  `"{repository.name} — {issue.issueTitle}"` (join qua `repoId`, giống
  cách `columns.tsx` join issue vào feedback). Field `issueId`.
- Nếu "mới": hiện thêm **Section 1b — Repository** (xem dưới) + 3 input:
  `newIssueTitle` (bắt buộc), `newIssueUrl`, `newIssueIid`.

**Section 1b — Repository** (chỉ hiện khi `issueMode === 'new'`):
- `RadioGroup`: "Repository có sẵn" / "Repository mới" (field `repoMode`).
- Nếu "có sẵn": `Select` liệt kê `GET /repositories`, field `repositoryId`.
- Nếu "mới": input `newRepoName` (bắt buộc), `newRepoUrl`, `newRepoDescription`
  (`Textarea`).

**Section 2 — Feedback** (luôn hiện):
- `title` (`Input`, bắt buộc).
- `description` (`Textarea`, optional).
- `priority` (`Select`, mặc định `medium`, 4 option dùng lại
  `FEEDBACK_PRIORITY_LABEL` đã có).
- `assigneeIds`: danh sách `Checkbox` (mỗi dòng 1 developer active, từ
  `useUsersQuery()` lọc client-side), optional, mặc định rỗng.

Nút submit: "Tạo feedback", disabled khi `mutation.isPending`. Lỗi từ
mutation hiển thị dưới dạng 1 dòng `text-destructive` phía trên nút submit
(join `error.message` giống các form khác trong repo).

## Routing & quyền

- `PATHS.feedbackCreate = '/feedbacks/new'`.
- Route đăng ký trong `routes/index.tsx`, cùng nhánh `RequireFullAuth` +
  `AppLayout` (path `'feedbacks/new'`). React Router v6+ (repo đang dùng
  v7.18.1) tự chấm điểm route theo độ cụ thể (`computeScore` trong
  `react-router` — segment tĩnh luôn được ưu tiên hơn segment `:param`), nên
  `feedbacks/new` sẽ tự động khớp đúng route đó thay vì bị
  `feedbacks/:feedbackId` nuốt mất, **bất kể thứ tự khai báo trong mảng
  route**. Vẫn nên đặt `'feedbacks/new'` trước `'feedbacks/:feedbackId'`
  trong file cho dễ đọc, nhưng không bắt buộc để đúng chức năng.
- `FeedbackCreatePage`: đọc `useMeQuery()`, nếu `data.role !== 'reviewer'`
  thì `<Navigate to={PATHS.feedbacks} replace />` (cùng pattern với
  `ForcePasswordChangePage` đang check `mustChangePassword`).
- `FeedbacksPage`: thêm nút "+ Tạo feedback" (icon `Plus` từ lucide-react)
  cạnh tiêu đề `<h1>Feedbacks</h1>`, chỉ render khi
  `useMeQuery().data?.role === 'reviewer'`, điều hướng đến
  `PATHS.feedbackCreate`.

## Testing / verification

- Unit/component test (Vitest + RTL + MSW, theo đúng stack đã dựng):
  - `useCreateFeedbackMutation`: test qua MSW rằng với input `issue.mode:
    'new'` + `repository.mode: 'new'`, hook gọi đúng thứ tự 3 API
    (`POST /repositories` → `POST /issues` dùng đúng `repoId` vừa tạo →
    `POST /feedbacks` dùng đúng `issueId` vừa tạo); và với `issue.mode:
    'existing'`, chỉ gọi thẳng `POST /feedbacks`, không gọi 2 API kia.
  - `FeedbackCreatePage`: test tích hợp qua MSW — toggle issueMode/repoMode
    ẩn/hiện đúng section; validate lỗi khi thiếu field bắt buộc theo từng
    mode; submit thành công điều hướng về `/feedbacks`; role !== reviewer
    bị redirect ngay khi vào trang.
  - `FeedbacksPage`: test nút "+ Tạo feedback" chỉ hiện với reviewer.
- `pnpm build` để đảm bảo không lỗi type (đặc biệt discriminated union phải
  compile đúng).
- Không thêm Playwright E2E riêng cho trang này trong lần này (đã có pattern
  E2E cho `/feedbacks`, thêm 1 luồng tạo repo+issue+feedback thật vào DB qua
  E2E sẽ để lại dữ liệu rác khó dọn — nếu cần sau này làm riêng, có xoá dữ
  liệu test sau khi chạy).
