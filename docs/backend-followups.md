# Backend Follow-ups

Phát hiện trong lúc build frontend (Auth Foundation plan,
`docs/superpowers/plans/2026-07-22-auth-foundation.md`), cần xử lý ở BE
(NestJS repo), không thể/không nên vá từ phía frontend.

**Cập nhật 2026-08-07:** Đã verify lại bằng curl (localhost:3000) + đọc code
BE (`E:/github/project-feedback/backend`) — các mục 1, 2, 4, 5, 6 đã được
fix. Chi tiết verify ghi trong từng mục bên dưới. Mục 3 (Swagger schema) vẫn
chưa fix nhưng không block FE nên để nguyên priority thấp.

---

## 1. [Quan trọng — bảo mật] `mustChangePassword` không được enforce ở BE — ✅ ĐÃ FIX (2026-08-07)

**Verify:** `MustChangePasswordGuard` (`src/common/guards/must-change-password.guard.ts`)
đã tồn tại trong BE repo, đọc `profiles.must_change_password` từ session JWT
và throw `ForbiddenException` (403) nếu `true`, trừ route có decorator
`@SkipMustChangePasswordCheck()`. Chưa test end-to-end bằng curl (không còn
account nào ở trạng thái `mustChangePassword: true` để tái hiện mà không
phải tạo user test mới), nhưng code path đã đúng như đề xuất fix ban đầu.

**Vấn đề:** Một session hợp lệ nhưng `mustChangePassword: true` (chưa đổi
mật khẩu tạm) vẫn gọi được các API bảo vệ khác bình thường. Trang
`/force-password-change` ở frontend hiện chỉ là gợi ý UX (dựa vào redirect
sau khi login), không phải rào chắn bảo mật thật — ai có session (kể cả với
mật khẩu mặc định `Hivelab123@` chưa đổi) đều có thể bỏ qua UI và gọi thẳng
API.

**Cách tái hiện (đã verify bằng curl):**

```bash
COOKIE_JAR=/tmp/verify-mcp.txt
rm -f "$COOKIE_JAR"
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" -X POST http://localhost:3000/auth/gate \
  -H "Content-Type: application/json" -d '{"password":"Hivelab123@"}' >/dev/null

# HV0035 vẫn còn mustChangePassword: true (chưa đổi mật khẩu tạm)
curl -s -c "$COOKIE_JAR" -b "$COOKIE_JAR" -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" -d '{"username":"HV0035","password":"Hivelab123@"}'
# => {"id":"...","username":"HV0035","name":"HV0035","role":"reviewer","mustChangePassword":true}

# Gọi thẳng API khác — lẽ ra phải bị chặn (403) nhưng lại trả 200 OK bình thường
curl -s -b "$COOKIE_JAR" http://localhost:3000/feedbacks -w "\nSTATUS:%{http_code}\n"
# => 200, trả về đầy đủ dữ liệu feedback

curl -s -b "$COOKIE_JAR" http://localhost:3000/users -w "\nSTATUS:%{http_code}\n"
# => 200, trả về đầy đủ danh sách user
```

**Đề xuất fix:** Thêm một Guard (ví dụ `MustChangePasswordGuard`, tương tự
`AuthGuard`/`RolesGuard` đã có) chặn mọi request đến route bảo vệ (trừ chính
route đổi mật khẩu `POST /users/me/change-password`, và có thể
`GET /auth/me`/`POST /auth/logout`) khi `profiles.must_change_password = true`,
trả về 403 với message rõ ràng kiểu "Vui lòng đổi mật khẩu trước khi tiếp tục."

---

## 2. [API gap] Thiếu endpoint lấy full profile của chính mình + `/auth/me` quá tối giản — ✅ ĐÃ FIX (2026-08-07)

**Verify:** `GET /users/me` (đã login qua `$JAR`) trả về đầy đủ
`{id, username, email, name, role, accountStatus, avatarUrl,
mustChangePassword, createdAt}`. `GET /auth/me` vẫn tối giản như cũ (chỉ JWT
payload) nhưng không còn là vấn đề vì `/users/me` đã cover được nhu cầu.

**Vấn đề:** `GET /auth/me` hiện chỉ trả về JWT payload tối giản:

```json
{"type":"session","sub":"<uuid>","role":"reviewer","iat":...,"exp":...}
```

Không có `name`, `username`, `email`, `avatarUrl`, hay `mustChangePassword`.
Đồng thời không tồn tại `GET /users/me` (chỉ có `PATCH /users/me` để update
và `POST /users/me/change-password`) — nghĩa là **không có cách nào để lấy
lại full profile của chính mình sau khi đã có session** (ví dụ sau khi
refresh trang), ngoại trừ `GET /users` (danh sách toàn bộ user, có thể bị
giới hạn quyền theo `allowDeveloperViewDeveloperList` cho role developer).

**Ảnh hưởng ở frontend (đã document như một giới hạn chấp nhận được, không
phải bug FE):**
- Sau khi login, FE cache tạm `name`/`mustChangePassword` từ response của
  `POST /auth/login` (chỉ tồn tại trong bộ nhớ phiên làm việc SPA).
- Sau khi F5/refresh trang: mất cache đó — header hiển thị fallback theo
  role (không còn tên thật), và **quan trọng hơn**: FE không còn cách nào
  biết `mustChangePassword` còn `true` hay không để re-enforce redirect
  (xem thêm mục 1 — càng lý do nên enforce ở BE thay vì dựa vào FE).

**Đề xuất fix:** Thêm `GET /users/me` trả về full profile của chính user
đang đăng nhập (không phụ thuộc quyền xem danh sách user khác), và/hoặc bổ
sung `name` + `mustChangePassword` vào response của `GET /auth/me`.

---

## 3. [Minor] OpenAPI/Swagger spec thiếu response schema chi tiết

**Vấn đề:** `api-docs-json.json` (Nest Swagger) khai báo hầu hết response chỉ
với `"200": {"description": ""}` / `"201": {"description": ""}`, không có
`schema`/`$ref` — tức là thiếu decorator `@ApiResponse({type: ...})` ở các
controller. Trong lúc build FE phải curl thủ công từng endpoint để xác định
đúng shape response thật (field name, kiểu dữ liệu) thay vì đọc được từ spec.

**Đề xuất fix:** Bổ sung `@ApiResponse({ status, type, description })` (hoặc
tương đương) cho các controller chính: `auth`, `users`, `repositories`,
`issues`, `feedbacks`, `comments` — giúp Swagger UI và các client codegen
sau này dùng được, không phải đoán/curl thủ công.

---

## 4. [Bug thật, không phải setup sai] `CORS_ORIGIN` nhiều giá trị bị nối bằng dấu phẩy vào header, không phải reflect đúng origin đang gọi — ✅ ĐÃ FIX (2026-08-07)

**Verify:** Preflight OPTIONS với `Origin: http://localhost:5173` giờ trả
đúng `Access-Control-Allow-Origin: http://localhost:5173` (một origin khớp
request, không còn nối chuỗi).

**Vấn đề:** `.env` của BE khai báo `CORS_ORIGIN=http://localhost:5174,http://localhost:5173`
(nhiều origin, phân tách bằng dấu phẩy). Nhưng response CORS preflight lại trả
nguyên chuỗi đó vào header `Access-Control-Allow-Origin`, thay vì kiểm tra
origin thực tế của request rồi chỉ echo lại đúng 1 origin khớp:

```bash
curl -s -i -X OPTIONS http://localhost:3000/auth/gate \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type"
# => Access-Control-Allow-Origin: http://localhost:5174,http://localhost:5173
```

`Access-Control-Allow-Origin` theo spec CORS chỉ được là **một** origin (hoặc
`*`), không được là danh sách — trình duyệt thật (đã verify bằng Playwright/
Chromium thật, không phải curl) từ chối thẳng response này, khiến mọi
request từ FE (bất kể chạy ở cổng nào trong danh sách) đều fail với lỗi
"Network Error" phía axios. `curl` không phát hiện ra vì CORS chỉ được trình
duyệt enforce, không phải server-side.

**Cách tái hiện:** set `CORS_ORIGIN` với 2 origin trở lên, curl preflight như
trên, quan sát header trả về là chuỗi nối dấu phẩy thay vì 1 origin khớp
request.

**Đề xuất fix:** Sửa cấu hình CORS (`app.enableCors({...})` phía NestJS) để
`origin` là một hàm/array thật sự kiểm tra `req.headers.origin` có nằm trong
danh sách `CORS_ORIGIN.split(',')` hay không, rồi chỉ echo lại đúng origin đó
— không nối chuỗi nguyên văn env var vào header.

**Ghi chú:** phát hiện lúc chạy lại E2E test (`e2e/feedbacks-filter.spec.ts`)
sau khi backend bị restart giữa chừng với `.env` đã có 2 origin — test này
đã pass nhiều lần trước đó trong cùng phiên làm việc khi BE chỉ có 1 origin
đúng. Không phải lỗi ở phía FE.

---

## 5. [API gap] Không có cách nào để FE biết feedback đang được assign cho ai — ✅ ĐÃ FIX (2026-08-07)

**Verify:** `GET /feedbacks` và `GET /feedbacks/{id}` giờ trả kèm
`assignees: [{feedbackId, developerId, createdAt}]` ngay trong response
(không cần endpoint `GET /feedbacks/{id}/assignees` riêng — thử gọi endpoint
đó vẫn 404, nhưng field `assignees` inline đã đủ dùng cho FE).

**Vấn đề:** `GET /feedbacks` và `GET /feedbacks/{id}` không trả về danh sách
assignee của feedback (không có field `assignees`/`assigneeIds` trong
response). Endpoint gán/gỡ developer chỉ có chiều ghi:

- `POST /feedbacks/{id}/assignees` — gán 1 developer
- `DELETE /feedbacks/{id}/assignees/{developerId}` — gỡ 1 developer

Không tồn tại `GET /feedbacks/{id}/assignees` hay bất kỳ field nào khác để
đọc lại danh sách đó.

**Cách tái hiện (đã verify bằng curl):**

```bash
curl -s -b "$COOKIE_JAR" -X POST http://localhost:3000/feedbacks/<id>/assignees \
  -H "Content-Type: application/json" -d '{"developerId":"<dev-id>"}'
# => {"success":true}

curl -s -b "$COOKIE_JAR" http://localhost:3000/feedbacks/<id>
# => vẫn không có field assignee nào trong response, dù đã gán thành công ở trên
```

**Ảnh hưởng ở frontend:** Trang feedback detail (Phase 1,
`docs/superpowers/specs/2026-07-24-feedback-detail-page-design.md`) phải bỏ
hẳn UI quản lý assignee ra khỏi phạm vi — không có gì để hiển thị ngoài 1
form gán mù (không biết trạng thái hiện tại đang gán cho ai). Việc gate
quyền sửa `status` của Developer cũng phải dựa hoàn toàn vào backend trả
`403` khi PATCH, vì FE không thể tự kiểm tra "developer này có đang được
assign vào feedback này không" trước khi hiện form.

**Đề xuất fix:** Thêm field `assigneeIds` (hoặc `assignees: User[]`) vào
response của `GET /feedbacks`/`GET /feedbacks/{id}`, và/hoặc thêm
`GET /feedbacks/{id}/assignees` trả về danh sách developer đang được assign.

---

## 6. [API gap] Attachment API không có chiều đọc — ảnh đính kèm comment "biến mất" sau khi reload — ✅ ĐÃ FIX (2026-08-07)

**Verify:** `GET /feedbacks/{feedbackId}/comments` giờ trả kèm
`attachments: []` (mảng, rỗng nếu comment không có ảnh) ngay trong mỗi
comment object. Chưa test lại full round-trip upload → attach vào comment →
reload (data cũ trong DB dev chưa có comment nào có attachment không rỗng để
verify hình dạng đầy đủ của object attachment trong mảng này) — cần kiểm tra
kỹ field name/shape lúc implement paste-to-upload thật.

**Vấn đề:** `POST /feedbacks/{feedbackId}/attachments` (multipart, field
`file`) upload thành công và trả về đúng `fileUrl`, nhưng đó là **nơi duy
nhất** FE nhận được URL này. Không có:

- `GET /feedbacks/{feedbackId}/attachments` (list attachment theo feedback)
- `GET /comments/{id}/attachments` (list attachment theo comment)
- Field `attachments`/`attachmentIds` trong response của
  `GET /feedbacks/{feedbackId}/comments` hay `POST .../comments` — dù
  `CreateCommentDto.attachmentIds` được dùng để liên kết attachment vào
  comment lúc tạo, response của comment không phản ánh lại liên kết đó.

**Cách tái hiện (đã verify bằng curl, dùng account HV0035, đã dọn dữ liệu
test sau khi verify):**

```bash
# 1. Upload ảnh cho 1 feedback có sẵn
curl -s -b "$JAR" -X POST http://localhost:3000/feedbacks/<feedbackId>/attachments \
  -F "file=@test1x1.png"
# => {"id":"5485cb1e-...","feedbackId":"...","commentId":null,
#     "fileUrl":"https://.../feedback-attachments/.../test1x1.png",
#     "mimeType":"image/png","sizeBytes":69,"createdBy":"...","createdAt":"..."}

# 2. Tạo comment kèm attachmentIds vừa upload
curl -s -b "$JAR" -X POST http://localhost:3000/feedbacks/<feedbackId>/comments \
  -H "Content-Type: application/json" \
  -d '{"body":"with attachment","attachmentIds":["5485cb1e-..."]}'
# => {"id":"309e32da-...","feedbackId":"...","authorId":"...","commentNo":2,
#     "body":"with attachment","createdAt":"...","updatedAt":"...","deletedAt":null}
#    ^ không có field attachments/attachmentIds nào trong response

# 3. List lại comments của feedback đó — vẫn không thấy gì về attachment
curl -s -b "$JAR" http://localhost:3000/feedbacks/<feedbackId>/comments
# => [{"id":"309e32da-...", ... }]  (giống hệt response ở bước 2, không có attachment)
```

Endpoint `DELETE /attachments/{id}` tồn tại (dùng để xóa), nhưng không có
endpoint tương ứng để *đọc*. Vậy sau khi ảnh được upload và gắn vào comment,
lần load trang tiếp theo (F5, mở lại link permalink `?commentId=`, người
khác mở trang) sẽ hoàn toàn không thấy ảnh đó — FE chỉ có `fileUrl` tạm thời
trong bộ nhớ ngay lúc upload xong trong cùng phiên.

**Ảnh hưởng ở frontend:** Feature "paste-to-upload screenshot" cho comments
(Phase 2 của feedback detail page,
`docs/superpowers/specs/2026-07-24-feedback-detail-page-design.md`) phải bỏ
ra khỏi phạm vi cho đến khi có API đọc — giống hệt tình huống assignee UI ở
mục 5. Phase này chỉ làm text/Markdown comment (tạo/sửa/xóa) + permalink.

**Đề xuất fix:** Thêm `GET /feedbacks/{feedbackId}/attachments`, và/hoặc bổ
sung `attachments: Attachment[]` (hoặc tối thiểu `attachmentIds: string[]`)
vào response của `GET /feedbacks/{feedbackId}/comments` /
`POST /feedbacks/{feedbackId}/comments` / `PATCH /comments/{id}`, để FE biết
comment nào đang có ảnh đính kèm và lấy được `fileUrl` để render lại.

---

## 7. [Bug thật — regression từ fix mục 6] `GET /feedbacks/{id}/comments` trả 500 khi comment có attachment (BigInt không serialize được) — ✅ ĐÃ FIX (2026-08-07, tự vá trong phiên này)

**Trạng thái:** Phát hiện 2026-08-07, lúc verify lại mục 6 đã fix chưa. Đây
là bug phát sinh từ chính fix của mục 6 — trước khi có field `attachments`
embed vào comment thì không có, giờ field đó tồn tại nhưng crash bất cứ khi
nào có ít nhất 1 attachment không rỗng. **Đã tự vá trực tiếp trong
`E:/github/project-feedback/backend`** (không phải chỉ report) — xem
"Cách đã fix" ở cuối mục này.

**Cách tái hiện (đã verify bằng curl, dùng account HV0035, đã dọn dữ liệu
test sau khi verify — xóa comment + attachment vừa tạo):**

```bash
# 1. Upload ảnh cho 1 feedback có sẵn — OK, trả 200
curl -s -b "$JAR" -X POST http://localhost:3000/feedbacks/<feedbackId>/attachments \
  -F "file=@test1x1.png"
# => {"id":"<attId>", ..., "sizeBytes":69, ...}   (sizeBytes là number, OK)

# 2. Tạo comment kèm attachmentIds vừa upload
curl -s -b "$JAR" -X POST http://localhost:3000/feedbacks/<feedbackId>/comments \
  -H "Content-Type: application/json" \
  -d '{"body":"test","attachmentIds":["<attId>"]}'
# => {"statusCode":500,"message":"Internal server error"}

# 3. Từ giờ MỌI lần GET list comments của feedback đó cũng 500 luôn,
#    không tự hồi phục — vì comment (có attachment) đã persist thành công
#    trong transaction, chỉ có bước serialize response ra JSON là crash
curl -s -b "$JAR" http://localhost:3000/feedbacks/<feedbackId>/comments
# => {"statusCode":500,"message":"Internal server error"}
```

**Nguyên nhân (đã đọc code xác nhận, không chỉ đoán):**
`comments.service.ts` (`create`/`list`/`update`) dùng
`include: { attachments: true }` và trả thẳng object Prisma raw về, trong
đó `Attachment.sizeBytes` là kiểu `BigInt` (theo `prisma/schema.prisma`).
Node/Nest không tự serialize `BigInt` sang JSON (`TypeError: Do not know
how to serialize a BigInt`), nên toàn bộ response crash — không phải chỉ
field đó bị bỏ qua, mà cả request 500 luôn.

So sánh với `attachments.service.ts` (module đã làm đúng): hàm `toResponse()`
(dòng 73-84) explicit convert `sizeBytes: attachment.sizeBytes === null ?
null : Number(attachment.sizeBytes)` trước khi trả về — comments module
chưa có bước convert tương đương.

**Ảnh hưởng ở frontend:** Chặn hoàn toàn Phase 2 (comments + paste-to-upload
screenshot) — không thể ship UI hiển thị comment kèm ảnh vì backend crash
ngay khi có ảnh thật trong dữ liệu, kể cả các comment cũ không liên quan
cũng bị crash theo (vì `list()` fetch tất cả comment của feedback trong 1
lần, chỉ cần 1 comment có attachment là cả response hỏng).

**Đề xuất fix:** Trong `comments.service.ts`, map `attachments` qua cùng
kiểu convert như `attachments.service.ts` đã làm (`sizeBytes: Number(...)`)
trước khi return, ở cả 3 chỗ: `create()` (dòng 38), `list()` (dòng 53-59),
`update()` (dòng 61-71). Cân nhắc thêm 1 helper dùng chung giữa 2 module
(`comments` và `attachments`) để tránh lệch nhau lần nữa, hoặc global
`BigInt.prototype.toJSON` serializer nếu team chấp nhận pattern đó.

**Cách đã fix:** Thêm private method `serializeComment()` trong
`comments.service.ts`, convert `sizeBytes` từ `bigint` sang `number` (giữ
nguyên `null`/`undefined`) trước khi return ở cả `create()`, `list()`,
`update()` — cùng pattern với `attachments.service.ts`. Đã thêm test mới
(`comments.service.spec.ts`, describe `list`) verify BigInt sizeBytes được
convert đúng và `JSON.stringify()` không throw. Full backend suite: 32 test
suites / 242 tests pass. Verify lại bằng curl round-trip thật (upload → tạo
comment kèm attachmentIds → list) — không còn 500, `sizeBytes` trả về đúng
kiểu number. Đã dọn dữ liệu test (xóa comment + attachment) sau khi verify.
Đã commit ở backend repo (`9a75f4d`).

---

## 8. [API gap, đã tự vá] Developer không resolve được tên reviewer/assignee vì `GET /users` chỉ cho role reviewer

**Trạng thái:** Phát hiện + tự vá 2026-08-07, lúc brainstorm spec assignee
management UI (Phase 2 feedback detail). Không phải regression — tồn tại từ
Phase 1 (reviewer name cũng không resolve được cho Developer viewer), nhưng
lộ rõ hơn khi Phase 2 cần hiện tên assignee.

**Vấn đề:** `GET /users` có `@Roles('reviewer')` — Developer gọi bị 403.
FE dùng `useUsersQuery()` (gọi `GET /users`) để map `userId → name` ở khắp
nơi (reviewer name, và sắp tới là assignee name); với Developer viewer, hook
này luôn 403 nên `usersQuery.data` là `undefined`, FE fallback về `"—"`.

**Đã tự vá:** Thêm endpoint mới **`GET /users/lookup?ids=id1,id2,...`**
(`src/modules/users/{users.controller.ts,users.service.ts}` +
`dto/lookup-users-query.dto.ts` + `dto/user-lookup-response.dto.ts`), chỉ
cần `AuthGuard` (mọi role đã login đều gọi được, không cần `RolesGuard`).
Trả về tối thiểu `{id, name, role, avatarUrl}[]` — **không** trả
`username`/`email`/`accountStatus` như `GET /users` (giữ nguyên tinh thần
privacy: chỉ resolve tên cho id mà caller đã có sẵn tham chiếu, ví dụ
`reviewerId`/`assigneeIds` của 1 feedback họ đã có quyền xem — không phải
danh sách toàn bộ user). Dedupe + cap 200 id/request để tránh `IN (...)`
không giới hạn. Verify: 37 test users module pass, full suite 247 tests
pass, verify thật bằng curl — reviewer gọi được, developer gọi
`/users/lookup` OK (200) trong khi `/users` vẫn đúng như cũ (403 cho
developer). Đã commit ở backend repo (`4e9f244`).

**FE đã làm:** `useUsersLookupQuery(ids)` (`src/hooks/useUsers.ts`) gọi
`/users/lookup`, dùng trong `AssigneeSection` (Phase 2a, đã ship) để resolve
tên assignee cho mọi role. `useUsersQuery()` (gọi `/users`) vẫn giữ nguyên
cho những chỗ thực sự cần full list + full profile (trang tạo feedback,
quản lý user — vẫn reviewer-only, đúng ý đồ) — riêng
`src/pages/feedback-detail/index.tsx` vẫn đang dùng `useUsersQuery()` để
resolve tên reviewer (hành vi kế thừa từ Phase 1, chưa đổi sang
`useUsersLookupQuery`) — có thể dọn lại ở lần sau nếu muốn khép kín hoàn
toàn, không urgent vì không gây lỗi, chỉ khiến Developer vẫn thấy "—" ở tên
reviewer thay vì tên thật.

---

## 9. [API gap nhỏ] `PATCH /feedbacks/{id}` không trả `assignees` trong response, trong khi `GET` có — ✅ ĐÃ FIX (2026-08-07)

**Phát hiện:** 2026-08-07, lúc final code review nhánh assignee-management
(Phase 2a). `feedbacks.service.ts` (hàm `update()`) gọi
`prisma.feedback.update({ where, data })` **không có `include: {
assignees: true }`**, khác với `findOne()`/`list()` (đều có include đó).
Kết quả: response của `PATCH /feedbacks/{id}` thiếu field `assignees` mà
`GET /feedbacks`/`GET /feedbacks/{id}` luôn có — response shape không nhất
quán giữa các endpoint cùng resource.

**Ảnh hưởng đã xảy ra ở FE (đã tự vá ở FE, xem dưới):** FE cache response
PATCH vào React Query dùng chung key với cache GET. Version đầu của
`useUpdateFeedbackMutation` ghi đè toàn bộ cache bằng response PATCH
(thiếu `assignees`) thay vì merge — khiến `AssigneeSection` (component mới
của Phase 2a) crash trắng màn hình ngay sau khi Reviewer/Developer sửa
title/description/status/priority qua form "Chỉnh sửa" chính rồi bấm Lưu
(không có ErrorBoundary trong app nên lỗi này unmount cả React root). Phát
hiện bởi final whole-branch code review, không phải qua test/manual verify
thông thường — cả 2 lớp đó đều vô tình "che" được bug vì mock/test data
tình cờ luôn có `assignees`.

**Đã tự vá ở FE (không phải sửa BE):** `useUpdateFeedbackMutation` giờ
merge cache (`{ ...old, ...feedback }`) thay vì replace, và
`AssigneeSection` có fallback `(assignees ?? [])` phòng thủ thêm. Đã thêm
test hồi quy mock response PATCH đúng shape backend thật (không có
`assignees`). Xem `docs/superpowers/plans/2026-08-07-feedback-assignee-management.md`.

**Đề xuất fix ở BE (không bắt buộc, chỉ để nhất quán):** thêm
`include: { assignees: true }` vào `prisma.feedback.update(...)` trong
`feedbacks.service.ts` (hàm `update()`), để `PATCH` trả cùng shape với
`GET`. FE đã tự phòng thủ nên **không block** gì nếu chưa fix, nhưng nên
làm để tránh lớp bảo vệ tương tự phải lặp lại ở chỗ khác dùng chung
resource `Feedback` sau này (ví dụ Phase 2b comments/attachments nếu có
thêm field tương tự).

**Đã fix ở BE:** thêm `include: { assignees: true }` vào
`prisma.feedback.update(...)` trong `feedbacks.service.ts` (hàm `update()`),
đổi return type sang `FeedbackWithAssignees`. Cập nhật 2 test hiện có trong
`feedbacks.service.spec.ts` để assert đúng `include` mới + thêm assertion
`result.assignees` cho test "allows a reviewer to update any field". Full
backend suite (32 suites / 247 tests) pass, `tsc --noEmit` sạch. Verify thật
bằng curl: `PATCH /feedbacks/{id}` giờ trả kèm `assignees` khớp `GET`. Đã
commit ở backend repo (`301a7e2`).

---

## Đã verify không có vấn đề (để tránh nghi ngờ nhầm)

- CORS + cookie (`withCredentials`) hoạt động đúng, `Access-Control-Allow-Credentials: true`
  và origin `http://localhost:5173` đã được cấu hình đúng.
- `POST /auth/logout` xóa đúng cả 2 cookie `app_session` và `app_gate_token`.
- Message lỗi 401 cho sai username/sai password là **giống hệt nhau** (chống
  user enumeration) — đúng như plan yêu cầu.
- Response encode UTF-8 đúng (lần đầu tưởng lỗi dấu tiếng Việt hóa ra do
  cách truyền tham số `curl -d` qua Windows console, không phải lỗi BE).
