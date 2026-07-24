# Backend Follow-ups

Phát hiện trong lúc build frontend (Auth Foundation plan,
`docs/superpowers/plans/2026-07-22-auth-foundation.md`), cần xử lý ở BE
(NestJS repo), không thể/không nên vá từ phía frontend.

---

## 1. [Quan trọng — bảo mật] `mustChangePassword` không được enforce ở BE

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

## 2. [API gap] Thiếu endpoint lấy full profile của chính mình + `/auth/me` quá tối giản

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

## 4. [Bug thật, không phải setup sai] `CORS_ORIGIN` nhiều giá trị bị nối bằng dấu phẩy vào header, không phải reflect đúng origin đang gọi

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

## 5. [API gap] Không có cách nào để FE biết feedback đang được assign cho ai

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

## Đã verify không có vấn đề (để tránh nghi ngờ nhầm)

- CORS + cookie (`withCredentials`) hoạt động đúng, `Access-Control-Allow-Credentials: true`
  và origin `http://localhost:5173` đã được cấu hình đúng.
- `POST /auth/logout` xóa đúng cả 2 cookie `app_session` và `app_gate_token`.
- Message lỗi 401 cho sai username/sai password là **giống hệt nhau** (chống
  user enumeration) — đúng như plan yêu cầu.
- Response encode UTF-8 đúng (lần đầu tưởng lỗi dấu tiếng Việt hóa ra do
  cách truyền tham số `curl -d` qua Windows console, không phải lỗi BE).
