# MR-like Feedback Web App — Project Plan & Tech Stack

> Ngày lập plan: 2026-06-29
> Cập nhật: bổ sung comment permalink, permission setting cho developer visibility, comment editor Markdown đơn giản, security/auth bằng cookie JWT, app access gate, lock account sau 5 lần đăng nhập sai, reviewer-managed account registration, email seed cho initial Reviewer, App Access Password dùng chung, unlock account chỉ bởi Reviewer, quy trình generate hash cho App Access Password.
> Cập nhật 2026-07-14: chốt Backend dùng **NestJS** (tự host, không dùng Cloudflare Pages Functions/BFF). Supabase chỉ còn vai trò hạ tầng Postgres + Storage.
> Mục tiêu: tạo một web app nội bộ có trải nghiệm gần giống workflow feedback của Merge Request/MR, nhưng không phụ thuộc vào việc reviewer phải tham gia trực tiếp vào GitLab project/repo.

---

## 1. Bối cảnh dự án

Trong quy trình hiện tại, developer thực hiện tag/issue là một người, còn reviewer là người không trực tiếp tham gia vào dự án. Vì vậy reviewer không thể tạo Merge Request hoặc để lại feedback trực tiếp trong GitLab MR như workflow thông thường.

Web app này được xây dựng để reviewer có thể:

- Tạo feedback dựa trên issue/link/repo cụ thể.
- Gắn feedback cho developer liên quan.
- Comment qua lại với developer.
- Copy comment ID/permalink để gửi qua tin nhắn; khi user mở link thì tự động scroll đúng đến comment đó.
- Paste ảnh screenshot từ clipboard để minh họa lỗi/feedback.
- Theo dõi trạng thái xử lý feedback.
- Quản lý tổng hợp developer đã xử lý issue nào.

Developer chỉ được xem dữ liệu liên quan đến chính mình.

---

## 2. Mục tiêu chính

Web app không cần clone toàn bộ GitLab MR. Mục tiêu đúng hơn là:

> Một hệ thống **Issue-based Feedback Tracker** cho reviewer và developer.

Tính năng trọng tâm:

1. Có màn **App Access Gate** trước login: user phải nhập mật khẩu truy cập website trước, sau đó mới vào được màn login.
2. Login bằng username/password; session/JWT lưu bằng cookie bảo mật thay vì localStorage.
3. Reviewer tạo feedback gắn với một issue/repo.
4. Reviewer assign/mention developer liên quan.
5. Developer chỉ xem được feedback của chính mình theo setting mặc định.
6. Hai bên có thể comment qua lại.
7. Mỗi comment có thể copy link/comment ID để chia sẻ nhanh.
8. Có thể paste ảnh screenshot từ clipboard vào comment/feedback.
9. Có notification trong app, và có thể mở rộng browser push notification.
10. Có trang list để reviewer xem tổng hợp tất cả developer, còn developer chỉ xem dữ liệu của bản thân.
11. Reviewer có thể tạo tài khoản developer/reviewer khác và mở khóa tài khoản bị khóa tạm thời.

---

## 3. Phạm vi MVP

### 3.1. Có trong MVP

- Màn App Access Gate trước login.
- Đăng nhập user bằng `username` + `password`.
- JWT/session được lưu bằng cookie bảo mật (`HttpOnly`/`Secure`/`SameSite`), do NestJS backend tự phát hành và verify.
- Phân quyền `reviewer` và `developer`.
- Lock tài khoản tạm thời sau 5 lần đăng nhập sai.
- Reviewer có quyền mở khóa tài khoản bị khóa.
- Reviewer tạo tài khoản developer/reviewer từ trang admin.
- Trang danh sách feedback.
- Trang chi tiết feedback.
- Tạo feedback mới.
- Nhập thông tin issue thủ công:
  - Issue URL.
  - Repo/project name.
  - Issue title.
  - Issue ID/IID nếu có.
  - Issue created date nếu cần.
- Assign developer vào feedback.
- Comment trong feedback detail.
- Copy comment link/comment ID.
- Khi truy cập comment link, tự động scroll và highlight đúng comment.
- Paste/upload ảnh trong comment.
- Trạng thái feedback:
  - `open`
  - `in_progress`
  - `resolved`
  - `closed`
- In-app notification realtime qua WebSocket (NestJS Gateway).
- Reviewer xem tất cả dữ liệu.
- Developer mặc định chỉ xem dữ liệu liên quan đến chính mình.
- Có cấu hình quyền để sau này có thể bật/tắt việc developer xem feedback của developer khác nếu quy trình thay đổi.

### 3.2. Chưa cần làm trong MVP

- Suggestion code.
- Review từng dòng code như GitLab diff.
- Rich text editor/WYSIWYG phức tạp kiểu Notion/Google Docs.
- GitLab API auto sync.
- Approval flow phức tạp.
- CI/CD check.
- Diff viewer.
- Đồng bộ comment ngược lại GitLab.

---

## 4. User role & permission

## 4.1. Reviewer

Reviewer có quyền cao nhất trong app.

Reviewer có thể:

- Xem tất cả feedback.
- Xem tất cả developer.
- Tạo feedback.
- Sửa feedback.
- Xóa/đóng feedback nếu cần.
- Assign developer vào feedback.
- Comment trong mọi feedback.
- Upload/paste ảnh.
- Quản lý trạng thái feedback.
- Xem dashboard tổng hợp.
- Tạo tài khoản developer/reviewer khác.
- Mở khóa tài khoản bị khóa do đăng nhập sai quá số lần cho phép.
- Quản lý trạng thái tài khoản: active/temporarily locked/disabled nếu cần.

## 4.2. Developer

Developer mặc định chỉ được xem dữ liệu của chính mình. Tuy nhiên quyền này cần được thiết kế dạng cấu hình để sau này có thể thay đổi mà không phải sửa nhiều code phân quyền.

Developer có thể:

- Xem feedback được assign/mention đến mình.
- Xem issue liên quan đến feedback của mình.
- Comment trong feedback của mình.
- Upload/paste ảnh nếu cần phản hồi.
- Cập nhật trạng thái theo quyền được cấp, ví dụ chuyển `in_progress` hoặc request review lại.
- Quản lý tài khoản cá nhân: đổi mật khẩu, cập nhật avatar, đổi tên hiển thị.
- Không được thay đổi `username` đăng nhập.

Developer mặc định không được:

- Xem feedback của developer khác.
- Xem dashboard tổng hợp toàn bộ team.
- Xem danh sách toàn bộ developer nếu không cần thiết.
- Sửa/xóa feedback của reviewer, trừ khi được thiết kế quyền riêng.

### 4.3. Developer visibility setting

Vì quyền `Developer không được xem feedback của developer khác` vẫn đang cần suy nghĩ thêm, hệ thống nên có một cấu hình trung tâm để thay đổi về sau.

Khuyến nghị dùng enum thay vì chỉ boolean, để sau này mở rộng dễ hơn:

```txt
developer_feedback_visibility = assigned_only | same_project | all_developers
```

Ý nghĩa:

| Mode | Ý nghĩa | Giai đoạn khuyên dùng |
|---|---|---|
| `assigned_only` | Developer chỉ xem feedback được assign/mention đến mình | MVP mặc định |
| `same_project` | Developer xem feedback trong cùng repo/project mà mình tham gia | Có thể cân nhắc sau |
| `all_developers` | Developer xem toàn bộ feedback của developer khác | Chỉ bật nếu quy trình cần minh bạch toàn team |

Lưu ý: không chỉ ẩn ở UI. Quyền này phải được check ở tầng backend (NestJS Guard/service, mục 8) để developer không thể bypass bằng cách gọi thẳng API.

---

## 5. Tech stack đã chốt

## 5.1. Frontend

```txt
React + Vite + TypeScript
React Router
TanStack Query
React Hook Form + Zod
Tailwind CSS + shadcn/ui
Axios — gọi REST API của NestJS backend

Comment editor:
- Custom Markdown textarea
- react-markdown
- remark-gfm
- rehype-sanitize
- react-textarea-autosize
```

### Vai trò từng công cụ

| Công cụ | Vai trò |
|---|---|
| React | Xây dựng UI web app |
| Vite | Dev server và build tool nhanh |
| TypeScript | Type safety, giảm lỗi khi app lớn dần |
| React Router | Điều hướng login/list/detail/dashboard |
| TanStack Query | Fetch/cache/refetch data từ NestJS API |
| React Hook Form | Quản lý form tạo feedback/comment |
| Zod | Validate dữ liệu form |
| Tailwind CSS | Styling nhanh, nhất quán |
| shadcn/ui | Component UI đẹp, phù hợp dashboard nội bộ |
| Axios | Gọi REST API backend, tự động gửi cookie (`withCredentials: true`) |
| Custom Markdown textarea | Editor comment đơn giản, dễ custom giống GitLab |
| react-markdown | Render Markdown sang React component cho Preview/comment body |
| remark-gfm | Hỗ trợ GitHub Flavored Markdown như table, task list, strikethrough |
| rehype-sanitize | Sanitize HTML/Markdown output để giảm rủi ro XSS |
| react-textarea-autosize | Textarea tự tăng chiều cao khi nhập comment |

Frontend **không tự xử lý auth/cookie logic phức tạp** — chỉ gọi API của NestJS backend bằng axios; backend chịu trách nhiệm set/verify cookie `HttpOnly`.

---

## 5.2. Backend

```txt
NestJS (Node.js/TypeScript) — REST API server, tự host
PostgreSQL — dùng project Supabase hiện có (chỉ lấy connection string, không dùng Supabase Auth/RLS/Realtime)
Prisma — ORM, quản lý schema + migration
Passport JWT strategy + cookie-parser — auth tự triển khai
argon2 hoặc bcrypt — hash password (user password + App Access Gate password)
NestJS Guards/Interceptors — phân quyền reviewer/developer, feedback visibility
Supabase Storage — lưu ảnh/attachment, backend gọi bằng service role key
NestJS WebSocket Gateway (Socket.IO) — in-app notification/comment realtime
class-validator + class-transformer — validate DTO request
```

### Vai trò từng phần

| Công cụ | Vai trò |
|---|---|
| NestJS | Toàn bộ REST API: auth, feedback, comment, attachment, notification, admin |
| Prisma | Query/migrate Postgres, định nghĩa schema (mục 7) |
| PostgreSQL (Supabase) | Database chính, chỉ dùng như Postgres thuần qua connection string |
| Passport JWT + cookie-parser | Ký/verify JWT, đọc/ghi cookie `HttpOnly` phía server |
| argon2/bcrypt | Hash password lưu trong `profiles.password_hash` và App Access Gate password |
| NestJS Guards | Role guard (reviewer/developer), feedback visibility guard theo `permission_settings` |
| Supabase Storage | Lưu file ảnh, backend dùng `service role key` — key này **chỉ nằm ở backend**, không lộ ra frontend |
| NestJS WebSocket Gateway | Đẩy notification/comment mới/đổi trạng thái feedback theo thời gian thực |

Backend là nơi duy nhất chứa business logic và secret (JWT secret, App Access Password hash, Supabase service role key, DB connection string). Frontend chỉ gọi REST API qua axios, không có logic phân quyền hay secret nào ở phía client.

Có abstraction layer `uploadAttachment()` / `deleteAttachment()` trong backend để sau này đổi từ Supabase Storage sang Cloudflare R2 mà không phải sửa code gọi ở nơi khác (giữ nguyên `storage_provider` trong bảng `attachments`, xem mục 7.7).

---

## 5.3. Image Storage

### Giai đoạn đầu

```txt
Supabase Storage
```

Lý do:

- Setup nhanh, có sẵn project Supabase.
- Phù hợp MVP, ít việc vận hành.
- Backend gọi qua service role key, không cần tự dựng hạ tầng object storage.

### Khi ảnh nhiều hơn

```txt
Cloudflare R2
```

Lý do chọn Cloudflare R2 thay vì Cloudinary cho case này:

- App chủ yếu lưu screenshot feedback, không cần xử lý ảnh phức tạp.
- R2 phù hợp object storage dung lượng lớn.
- R2 có free tier tốt cho storage và operations.
- R2 không tính phí egress ra Internet trong free/paid pricing hiện tại.
- R2 có Object Lifecycle để tự động xóa object theo rule.

### Khi nào mới nên dùng Cloudinary?

Dùng Cloudinary nếu sau này cần:

- Resize ảnh tự động.
- Tạo thumbnail nhiều size.
- Crop/compress ảnh.
- Tối ưu WebP/AVIF.
- CDN image transformation mạnh.
- Quản lý media chuyên sâu.

Với web app feedback nội bộ, Cloudinary chưa cần thiết ở MVP.

---

## 5.4. Notification

### MVP

```txt
NestJS WebSocket Gateway (Socket.IO)
```

Dùng cho:

- Comment mới.
- Feedback mới được assign.
- Badge notification trong app.
- Cập nhật trạng thái feedback realtime.

### Giai đoạn sau

```txt
OneSignal hoặc Web Push API
```

Dùng cho browser push notification khi user không mở app.

Flow dự kiến:

```txt
User click button "Bật thông báo"
→ Browser xin quyền notification
→ Lưu push subscription/token
→ Khi reviewer tạo feedback/comment/mention
→ Gửi push notification đến developer liên quan
```

Khuyến nghị:

- MVP dùng in-app notification (WebSocket) trước.
- Browser push notification làm sau khi workflow feedback ổn định.
- Nếu muốn làm nhanh, dùng OneSignal.
- Nếu muốn tự kiểm soát nhiều hơn, dùng Web Push API + service worker + backend endpoint riêng.

---

## 5.5. Deploy

```txt
Frontend: Cloudflare Pages (static SPA)
Backend: Render (free tier, web service chạy NestJS)
Database + Storage: Supabase (Postgres qua connection string + Storage)
```

Lưu ý khi dùng Render free tier cho backend:

- Web service free tier tự "ngủ" sau ~15 phút không có traffic, request đầu tiên sau đó có cold start (~30-50s). Chấp nhận được với app nội bộ quy mô nhỏ (~10 người dùng).
- **Không dùng Render PostgreSQL free** — bị xoá sau 30 ngày nếu không nâng cấp, rủi ro mất dữ liệu thật. Dùng Postgres của Supabase vì không bị giới hạn thời gian.
- **Không lưu file vào local disk của Render** — disk free tier là ephemeral, mất dữ liệu mỗi lần redeploy/restart. Dùng Supabase Storage cho mọi file upload.
- WebSocket vẫn hoạt động trên Render free, nhưng kết nối rớt khi service ngủ; client cần tự reconnect khi có traffic mới.

Thông tin build dự kiến (frontend):

```txt
Build command: npm run build
Build output directory: dist
```

---

## 5.6. Security/Auth architecture

### 5.6.1. Yêu cầu bảo mật

```txt
1. Trước khi đến màn login, user phải nhập mật khẩu truy cập website.
2. Sau khi qua màn này mới đến login bằng username/password.
3. JWT/session được lưu bằng cookies HttpOnly.
4. Nhập sai mật khẩu đăng nhập quá 5 lần thì khóa tài khoản tạm thời.
5. Chỉ tài khoản có role Reviewer mới được mở khóa.
6. Tài khoản developer/reviewer không tự đăng ký public; Reviewer sẽ tạo tài khoản cho user khác.
7. User được đổi mật khẩu, đổi avatar, đổi tên hiển thị nhưng không được đổi username đăng nhập.
```

### 5.6.2. Quyết định đã chốt về quyền, đăng ký và đăng nhập

```txt
Initial Reviewer account:
- username: HV0035
- email: dotam@hivelab.com
- password tạm thời: Hivelab123@
- role: reviewer
- name mặc định: HV0035
- must_change_password: true
- account_status: active

App Access Password:
- Dùng chung cho toàn team.
- Nếu cần đổi, project owner/admin sẽ tự update trong DB.
- DB chỉ lưu hash, không lưu plain text.
- Phải dùng script generate hash trước khi update DB.

Account lock:
- Sai password login quá 5 lần thì account_status = temporarily_locked.
- Không tự động unlock trong MVP.
- Chỉ tài khoản role Reviewer được mở khóa.

Account registration:
- Không có public sign-up.
- Chỉ Reviewer truy cập được URL tạo tài khoản.
- Reviewer có thể tạo Developer hoặc Reviewer khác.
- Form tạo tài khoản gồm username, email, password, role.
- username, email, password, role đều bắt buộc.
- password mặc định là Hivelab123@.
- name ban đầu tự set bằng username.
- username không được đổi sau khi tạo.

Account management:
- Reviewer và Developer đều có quyền quản lý tài khoản cá nhân.
- Có thể đổi mật khẩu, đổi avatar, đổi tên hiển thị.
- Không được đổi username đăng nhập.
- Không được tự đổi role.
- Không được tự unlock account.
```

### 5.6.3. Kiến trúc auth

Toàn bộ auth nằm gọn trong NestJS backend — không cần lớp trung gian nào khác giữa frontend và backend.

```txt
Browser (React SPA)
  ↓ axios, withCredentials: true
NestJS Backend
  - AuthController: /auth/gate, /auth/login, /auth/logout, /auth/me
  - AuthGuard: verify JWT từ cookie cho route cần login
  - RolesGuard: check role reviewer cho route /admin/*
  - AuthService: hash/verify password, ký/verify JWT, quản lý failed_login_count
  ↓ Prisma
PostgreSQL (Supabase, chỉ dùng như Postgres thuần)
```

Lý do:

- Cookie `HttpOnly` không thể đọc bằng JavaScript, an toàn hơn localStorage trước rủi ro XSS.
- Password hash và JWT secret chỉ nằm trong backend, tuyệt đối không đưa ra frontend.
- Login bằng `username` được xử lý trực tiếp trong `AuthService` — tìm `profiles` theo `username`, verify password hash, không cần map sang email/hệ thống Auth ngoài nào.
- Lock account sau 5 lần sai được xử lý trong `AuthService`, không thể bypass bằng cách gọi API trực tiếp.

### 5.6.4. Cookie đề xuất

```txt
app_gate_token
- Mục đích: xác nhận user đã nhập đúng mật khẩu truy cập website.
- HttpOnly: true
- Secure: true
- SameSite: Lax hoặc Strict
- Max-Age: có thể 8h/24h tùy quy trình nội bộ

app_session
- Mục đích: lưu session/JWT sau login.
- HttpOnly: true
- Secure: true
- SameSite: Lax hoặc Strict
- Max-Age: theo session policy
```

Không nên lưu access token dài hạn trong localStorage nếu mục tiêu của dự án là ưu tiên bảo mật cookie.

### 5.6.5. App Access Gate flow

```txt
1. User truy cập website.
2. Frontend gọi /auth/me hoặc kiểm tra cookie app_gate_token khi vào route bảo vệ.
3. Nếu chưa có hoặc invalid → redirect tới /gate.
4. User nhập App Access Password.
5. NestJS AuthController so sánh với password hash lưu trong DB (app_security_settings).
6. Nếu đúng → set cookie app_gate_token.
7. Redirect tới /login.
8. Nếu sai → hiển thị lỗi chung, không tiết lộ chi tiết.
```

Quyết định đã chốt:

```txt
- App Access Password dùng chung cho toàn team.
- Nếu cần đổi password, admin/project owner có thể đổi trong DB.
- Không lưu password dạng plain text trong DB.
- DB chỉ nên lưu password hash, ví dụ app_gate_password_hash.
- Khi đổi App Access Password, phải dùng script generate hash trước rồi mới update app_gate_password_hash trong DB.
```

Khuyến nghị data lưu trong DB:

```sql
app_security_settings
- id text primary key -- ví dụ: default
- app_gate_password_hash text not null
- max_failed_login_attempts integer not null default 5
- updated_by uuid references profiles(id)
- updated_at timestamptz
```

Quy trình đổi App Access Password thủ công:

```txt
1. Admin/project owner chọn App Access Password mới.
2. Chạy script generate hash ở local hoặc môi trường an toàn.
3. Copy hash output.
4. Vào DB (Supabase Postgres) và update field app_gate_password_hash.
5. Không lưu password mới dưới dạng plain text trong DB, docs hoặc source code.
```

Ví dụ command dự kiến:

```bash
npm run security:hash-app-gate-password
```

Script chỉ nên in ra hash, không ghi password vào file log.

Lưu ý:

- Mật khẩu gate không được hard-code trong React source hoặc NestJS source.
- Nếu muốn tự đổi trong DB, chỉ update giá trị hash, không nhập password plain text.
- Bắt buộc chuẩn bị script CLI nhỏ để generate hash cho App Access Password mới.
- Script này có thể đặt tại `scripts/generate-app-gate-password-hash.ts` trong backend repo.
- Output của script chỉ dùng để copy vào field `app_gate_password_hash` trong bảng `app_security_settings`.
- Không commit App Access Password thật vào repo, kể cả repo private.
- Gate password chỉ là lớp bảo vệ ngoài, không thay thế login user/role/permission guard.

### 5.6.6. Login bằng username/password

```txt
1. User nhập username/password ở /login.
2. Frontend gọi POST /auth/login.
3. AuthController tìm profile theo username.
4. Nếu account đang locked/disabled → trả lỗi chung.
5. AuthService verify password bằng argon2/bcrypt so với profiles.password_hash.
6. Nếu sai:
   - tăng failed_login_count
   - nếu >= 5 → set account_status = temporarily_locked
7. Nếu đúng:
   - reset failed_login_count
   - ký JWT, set cookie app_session
   - trả thông tin profile tối thiểu cho frontend
```

Không nên để frontend query trực tiếp `profiles` theo username khi chưa đăng nhập, vì có thể làm lộ danh sách username/email.

### 5.6.7. Lock account sau 5 lần sai

Quy tắc MVP:

```txt
MAX_FAILED_LOGIN_ATTEMPTS = 5
Khi failed_login_count >= 5:
  account_status = temporarily_locked
  locked_at = now()
  lock_reason = too_many_failed_login_attempts
```

Khi tài khoản bị khóa:

```txt
- User không login được.
- Message hiển thị chung: Tài khoản đang bị khóa tạm thời. Vui lòng liên hệ reviewer.
- Chỉ Reviewer có quyền unlock.
```

Unlock flow:

```txt
1. Reviewer vào /admin/users.
2. Chọn user đang locked.
3. Click Unlock.
4. System set:
   account_status = active
   failed_login_count = 0
   locked_at = null
   unlocked_by = reviewer_id
   unlocked_at = now()
```

### 5.6.8. Reviewer tạo tài khoản

Không có public sign-up page.

Chỉ Reviewer truy cập được:

```txt
/admin/users/new
```

Form tạo user:

```txt
username: required, unique, không đổi sau khi tạo
email: required, unique
password: default = Hivelab123@
role: reviewer | developer
name: mặc định = username
```

Khuyến nghị bảo mật:

- Không hiển thị mặc định password quá lâu trên UI.
- Sau khi tạo account, set `must_change_password = true` để user phải đổi mật khẩu ở lần login đầu tiên.
- Reviewer chỉ nên copy thông tin account qua kênh nội bộ an toàn.
- Password được hash bằng argon2/bcrypt ngay trong `AuthService`/`UsersService`, không lưu plain text ở bất kỳ đâu.

### 5.6.9. Initial Reviewer account seed

Tài khoản Reviewer ban đầu đã chốt:

```txt
username: HV0035
email: dotam@hivelab.com
password: Hivelab123@
role: reviewer
name: HV0035
must_change_password: true
account_status: active
```

Ghi chú bảo mật:

- Không lưu password dạng plain text trong database, chỉ lưu `password_hash`.
- `Hivelab123@` chỉ nên là mật khẩu tạm thời.
- Sau lần đăng nhập đầu tiên, nên bắt buộc đổi mật khẩu bằng `must_change_password = true`.
- Seed account nên chạy bằng Prisma seed script (`prisma/seed.ts`), không tạo từ frontend.

### 5.6.10. Quản lý tài khoản cá nhân

Cả Reviewer và Developer đều có quyền truy cập:

```txt
/settings/account
```

Cho phép:

```txt
- Đổi mật khẩu
- Cập nhật avatar
- Đổi tên hiển thị
```

Không cho phép:

```txt
- Đổi username đăng nhập
- Tự đổi role
- Tự unlock account
```

### 5.6.11. Ý kiến phản biện/kỹ thuật cần cân nhắc

1. **App Access Gate bằng mật khẩu chung chỉ là lớp bảo vệ phụ.**
   Nó không thay thế login/role/permission guard. Nếu mật khẩu chung bị lộ thì ai cũng qua được màn gate.

2. **Default password `Hivelab123@` tiện nhưng rủi ro.**
   Nên bắt buộc user đổi mật khẩu lần đầu bằng `must_change_password = true`.

3. **Khóa sau 5 lần sai cần xử lý cẩn thận để tránh user bị khóa do người khác cố tình spam username.**
   Có thể thêm rate limit theo IP/device (NestJS Throttler) và log login attempts. Reviewer unlock là cần thiết, nhưng nên có log để biết lý do khóa.

4. **Username login cần chống user enumeration.**
   Khi login sai, không nên báo rõ `username không tồn tại` hay `password sai`. Nên dùng message chung: `Thông tin đăng nhập không đúng hoặc tài khoản không khả dụng.`

---

## 6. Kiến trúc tổng thể

```txt
User Browser
  ↓
React + Vite App (Cloudflare Pages)
  ↓ axios (withCredentials: true) gọi REST API
NestJS Backend (Render)
  - AuthController / Guards — App Access Gate, login, JWT cookie, phân quyền
  - FeedbacksController, CommentsController, AttachmentsController, UsersController, NotificationsGateway...
  ↓ Prisma
PostgreSQL (Supabase — chỉ dùng như Postgres thuần)

  ↓ (upload/xóa file)
Supabase Storage (qua service role key, chỉ gọi từ backend)

Giai đoạn sau khi ảnh nhiều:

NestJS Backend
  ↓ tạo presigned URL
Cloudflare R2
  ↓
Metadata lưu trong PostgreSQL (Supabase)
```

---

## 7. Data model đề xuất

## 7.1. profiles

Lưu thông tin tài khoản user. Vì không còn dùng Supabase Auth, bảng này tự chứa password hash và là nguồn xác thực duy nhất.

```sql
profiles
- id uuid primary key
- username text unique not null -- không cho đổi sau khi tạo, dùng để đăng nhập
- email text unique not null
- password_hash text not null -- hash bằng argon2/bcrypt, backend tự quản lý
- name text not null -- default = username khi tạo mới
- role text not null -- reviewer | developer
- gitlab_username text
- avatar_url text
- account_status text not null -- active | temporarily_locked | disabled
- failed_login_count integer not null default 0
- locked_at timestamptz
- locked_by uuid references profiles(id)
- lock_reason text
- unlocked_at timestamptz
- unlocked_by uuid references profiles(id)
- must_change_password boolean not null default true
- password_changed_at timestamptz
- created_by uuid references profiles(id)
- created_at timestamptz
- updated_at timestamptz
```

Ghi chú:

- `username` là giá trị dùng để đăng nhập, không cho user tự đổi.
- `password_hash` là nguồn xác thực duy nhất — backend tự hash/verify, không có hệ Auth ngoài nào quản lý.
- `name` là tên hiển thị, user được phép đổi.
- Khi Reviewer tạo user mới, `name` mặc định bằng `username`.
- `must_change_password` nên là `true` khi user được tạo bằng mật khẩu mặc định.

## 7.2. repositories

Lưu thông tin repo/project.

```sql
repositories
- id uuid primary key
- name text
- gitlab_project_url text
- description text
- created_at timestamptz
- updated_at timestamptz
```

## 7.3. issues

Lưu thông tin issue được nhập thủ công.

```sql
issues
- id uuid primary key
- repo_id uuid references repositories(id)
- issue_url text
- issue_title text
- issue_iid text
- issue_created_at timestamptz
- issue_status text
- created_at timestamptz
- updated_at timestamptz
```

## 7.4. feedbacks

Feedback chính do reviewer tạo.

```sql
feedbacks
- id uuid primary key
- issue_id uuid references issues(id)
- reviewer_id uuid references profiles(id)
- title text
- description text
- status text -- open | in_progress | resolved | closed
- priority text -- low | medium | high | urgent
- created_at timestamptz
- updated_at timestamptz
- closed_at timestamptz
```

## 7.5. feedback_assignees

Bảng quyết định developer nào được xem feedback nào.

```sql
feedback_assignees
- feedback_id uuid references feedbacks(id)
- developer_id uuid references profiles(id)
- created_at timestamptz
```

## 7.6. comments

Comment trong feedback detail.

```sql
comments
- id uuid primary key
- feedback_id uuid references feedbacks(id)
- author_id uuid references profiles(id)
- comment_no integer -- số thứ tự comment trong feedback, optional
- body text -- raw Markdown content
- created_at timestamptz
- updated_at timestamptz
- deleted_at timestamptz
```

Ghi chú:

- `id` dùng cho comment permalink/anchor.
- `comment_no` giúp UI hiển thị dễ đọc hơn, ví dụ `#1`, `#2`, `#3` trong từng feedback.
- Không cần lưu HTML render vào database ở MVP; chỉ lưu raw Markdown, khi hiển thị thì render bằng frontend.

## 7.7. attachments

Lưu metadata ảnh/file attach.

```sql
attachments
- id uuid primary key
- feedback_id uuid references feedbacks(id)
- comment_id uuid references comments(id)
- storage_provider text -- supabase | r2 | cloudinary
- bucket_name text
- file_path text
- file_url text
- mime_type text
- size_bytes bigint
- created_by uuid references profiles(id)
- created_at timestamptz
- expires_at timestamptz
- deleted_at timestamptz
```

Thiết kế `storage_provider` ngay từ đầu để sau này có thể chuyển từ Supabase Storage sang Cloudflare R2 mà không phải sửa lại toàn bộ database/UI.

## 7.8. notifications

Notification trong app.

```sql
notifications
- id uuid primary key
- user_id uuid references profiles(id)
- feedback_id uuid references feedbacks(id)
- type text -- assigned | commented | status_changed | mentioned
- title text
- body text
- is_read boolean
- created_at timestamptz
```

## 7.9. push_subscriptions

Dùng sau này nếu triển khai browser push notification.

```sql
push_subscriptions
- id uuid primary key
- user_id uuid references profiles(id)
- provider text -- onesignal | web_push
- endpoint text
- token text
- metadata jsonb
- created_at timestamptz
- updated_at timestamptz
```

## 7.10. permission_settings

Cấu hình quyền linh hoạt cho developer visibility.

```sql
permission_settings
- id uuid primary key
- developer_feedback_visibility text -- assigned_only | same_project | all_developers
- allow_developer_view_developer_list boolean
- allow_developer_update_status boolean
- updated_by uuid references profiles(id)
- updated_at timestamptz
```

Khuyến nghị:

```txt
developer_feedback_visibility = assigned_only
allow_developer_view_developer_list = false
allow_developer_update_status = true hoặc false tùy workflow
```

Có thể gom logic vào một service method dùng chung, ví dụ `PermissionsService.canViewFeedback(userId, feedbackId)`, để NestJS Guard/Controller nào cũng gọi lại được thay vì viết logic lặp lại (xem mục 8).

## 7.11. login_attempts

Lưu log đăng nhập để kiểm tra bảo mật và hỗ trợ unlock account.

```sql
login_attempts
- id uuid primary key
- username text
- user_id uuid references profiles(id)
- success boolean
- failure_reason text -- invalid_credentials | locked | disabled | gate_failed | unknown
- ip_address text
- user_agent text
- created_at timestamptz
```

Ghi chú:

- Không lưu password đã nhập.
- Có thể dùng để điều tra khi tài khoản bị khóa do nhập sai quá nhiều lần.
- Có thể bổ sung rate limit theo IP nếu cần (NestJS Throttler).

## 7.12. app_security_settings

Lưu các setting bảo mật có thể đổi sau này.

```sql
app_security_settings
- id text primary key -- default
- app_gate_enabled boolean not null default true
- app_gate_password_hash text not null
- max_failed_login_attempts integer not null default 5
- app_gate_cookie_max_age_seconds integer not null default 86400
- session_cookie_max_age_seconds integer
- require_password_change_on_first_login boolean not null default true
- updated_by uuid references profiles(id)
- updated_at timestamptz
```

Quyết định đã chốt:

```txt
App Access Password dùng chung toàn team.
Nếu cần đổi password, admin/project owner có thể đổi trong DB.
DB chỉ lưu password hash, không lưu password plain text.
```

Khuyến nghị MVP:

```txt
max_failed_login_attempts = 5
app_gate_enabled = true
require_password_change_on_first_login = true
```

## 7.13. user_account_audit_logs

Lưu lịch sử các thao tác quản lý account.

```sql
user_account_audit_logs
- id uuid primary key
- actor_id uuid references profiles(id)
- target_user_id uuid references profiles(id)
- action text -- create_user | unlock_user | disable_user | change_role | reset_password | update_profile
- metadata jsonb
- created_at timestamptz
```

Dùng để biết Reviewer nào đã tạo/mở khóa/sửa role user nào.

## 7.14. initial reviewer seed

Tài khoản Reviewer ban đầu:

```txt
username: HV0035
email: dotam@hivelab.com
password: Hivelab123@
role: reviewer
name: HV0035
must_change_password: true
account_status: active
```

Khuyến nghị seed bằng Prisma seed script (`prisma/seed.ts`), không tạo thủ công từ frontend.

## 7.15. comment permalink concept

Không cần tạo bảng riêng cho permalink. Có thể dùng `comments.id` để tạo anchor/link.

Link khuyến nghị:

```txt
/feedbacks/:feedbackId?commentId=:commentId
```

Hoặc dạng hash:

```txt
/feedbacks/:feedbackId#comment-:commentId
```

Khuyến nghị dùng query param `commentId` vì dễ xử lý hơn khi cần fetch comment, check quyền và scroll sau khi data load xong.

---

## 8. Authorization/permission logic concept

## 8.1. Nguyên tắc chung

- Không tin tưởng frontend để phân quyền — phân quyền chính phải nằm ở backend (NestJS Guard/service), không chỉ ẩn ở UI.
- Reviewer có thể xem/quản lý toàn bộ dữ liệu.
- Developer chỉ xem feedback/comment/attachment mà mình được assign (theo `permission_settings`).
- Các endpoint dùng Supabase service role key (upload/xóa file, admin user) phải nằm trong backend, không expose ra frontend.
- Các route admin như tạo user, unlock user phải check role Reviewer bằng `RolesGuard` trước khi chạy.

## 8.2. Logic quyền cơ bản

```txt
Reviewer:
- SELECT all feedbacks
- INSERT feedbacks
- UPDATE feedbacks
- DELETE nếu cần
- SELECT all comments/attachments
- SELECT all developers

Developer:
- SELECT feedbacks theo `developer_feedback_visibility`
- Mặc định: chỉ feedback mà developer_id exists trong feedback_assignees
- SELECT comments where feedback belongs to developer
- INSERT comments only into assigned feedback
- SELECT attachments only from assigned feedback
```

## 8.3. Service method cho quyền xem feedback

Nên gom logic vào một service method dùng chung để dễ thay đổi, thay vì viết rải rác trong nhiều controller:

```ts
// PermissionsService
async canViewFeedback(userId: string, feedbackId: string): Promise<boolean> {
  const user = await this.usersService.findById(userId);
  if (user.role === 'reviewer') return true;

  const settings = await this.getPermissionSettings();

  if (settings.developer_feedback_visibility === 'assigned_only') {
    return this.feedbackAssigneesRepo.exists({ feedbackId, developerId: userId });
  }

  if (settings.developer_feedback_visibility === 'same_project') {
    // developer có liên quan đến repo/project của feedback
  }

  if (settings.developer_feedback_visibility === 'all_developers') {
    return true;
  }

  return false;
}
```

`FeedbackAccessGuard` gọi `PermissionsService.canViewFeedback()` trước khi cho phép truy cập endpoint feedback detail/comment.

Lưu ý: chỉ reviewer được thay đổi `permission_settings` (check bằng `RolesGuard`).

---

## 9. Route/page đề xuất

```txt
/gate
/login
/force-password-change
/dashboard
/feedbacks
/feedbacks/new
/feedbacks/:feedbackId
/developers
/developers/:developerId
/issues
/settings/account
/settings/profile
/settings/notifications
/settings/permissions
/comments/:commentId -- optional redirect route
/admin/users
/admin/users/new
/admin/users/:userId
/admin/users/:userId/unlock
/admin/storage-cleanup
```

### Theo quyền

| Page | Reviewer | Developer |
|---|---:|---:|
| `/gate` | Có | Có |
| `/login` | Có | Có |
| `/force-password-change` | Có nếu bị yêu cầu đổi mật khẩu | Có nếu bị yêu cầu đổi mật khẩu |
| `/dashboard` | Xem toàn bộ | Xem dữ liệu của mình |
| `/feedbacks` | Tất cả feedback | Feedback được assign |
| `/feedbacks/new` | Có | Không hoặc hạn chế |
| `/feedbacks/:id` | Nếu tồn tại | Chỉ khi được assign |
| `/developers` | Tất cả developer | Không hoặc chỉ bản thân |
| `/settings/account` | Có: đổi password/avatar/name | Có: đổi password/avatar/name |
| `/settings/permissions` | Có | Không |
| `/comments/:commentId` | Redirect nếu có quyền | Redirect nếu có quyền |
| `/admin/users` | Có | Không |
| `/admin/users/new` | Có | Không |
| `/admin/users/:userId/unlock` | Có | Không |
| `/admin/storage-cleanup` | Có | Không |

---

## 10. Account registration & login flow

## 10.1. App Gate trước login

Trang đầu tiên khi user chưa có gate cookie:

```txt
/gate
```

UI chỉ cần đơn giản:

```txt
Nhập mật khẩu truy cập website
[Password input]
[Continue]
```

Nếu đúng mật khẩu:

```txt
Set-Cookie: app_gate_token=...; HttpOnly; Secure; SameSite=Lax
Redirect: /login
```

Nếu sai:

```txt
Hiển thị lỗi chung: Mật khẩu truy cập không đúng.
```

Không nên để React tự so sánh password gate, vì nếu password nằm trong JS bundle thì user có thể xem source để lấy. Việc so sánh luôn thực hiện ở NestJS backend.

## 10.2. Login bằng username/password

Form login:

```txt
username: required
password: required
```

Không dùng email làm username đăng nhập trên UI. Backend (`AuthController`) tìm profile theo username và verify password hash trực tiếp, không cần map qua hệ Auth ngoài nào.

## 10.3. Tạo tài khoản bởi Reviewer

Trang:

```txt
/admin/users/new
```

Form:

```txt
username: required
email: required
password: required, default = Hivelab123@
role: required, reviewer | developer
name: auto set = username
```

Flow:

```txt
1. Reviewer submit form.
2. UsersController check current user có role Reviewer không (RolesGuard).
3. UsersService hash password, tạo record profiles mới.
4. Set must_change_password = true.
5. Ghi audit log create_user.
```

## 10.4. Quản lý account cá nhân

Trang:

```txt
/settings/account
```

Cả Reviewer và Developer đều có quyền:

```txt
- đổi mật khẩu
- đổi avatar
- đổi name
```

Không có quyền:

```txt
- đổi username
- tự đổi role
- tự unlock account
```

## 10.5. Unlock account

Trang:

```txt
/admin/users/:userId
```

Reviewer có thể click:

```txt
Unlock account
```

Sau khi unlock:

```txt
account_status = active
failed_login_count = 0
locked_at = null
lock_reason = null
unlocked_by = current_reviewer_id
unlocked_at = now()
```

---

## 11. Comment editor & comment permalink flow

## 11.1. Comment editor UI

Layout comment editor theo hướng giống GitLab:

```txt
[Write] [Preview]                             Toolbar icons
┌──────────────────────────────────────────────────────┐
│ Write a comment or drag your files here...           │
│                                                      │
└──────────────────────────────────────────────────────┘
[Attach a file]
```

Các phần chính:

- Tab `Write`: nhập raw Markdown.
- Tab `Preview`: render Markdown giống khi gửi.
- Toolbar: insert cú pháp Markdown vào textarea.
- Attach file: chọn file thủ công.
- Paste image: paste ảnh từ clipboard.
- Drag & drop: có thể làm sau, không bắt buộc ở MVP.

## 11.2. Markdown syntax cần hỗ trợ ở MVP

````md
**bold**
*italic*
> quote
`inline highlight/code`
```
code block
```
- list
1. ordered list
- [ ] task item
[link text](https://example.com)
````

Quan trọng nhất cho yêu cầu hiện tại:

```md
`nội dung được nhấn mạnh`
```

Render ra inline code/highlight có background và color khác text thường.

## 11.3. Copy comment ID/permalink

Mỗi comment nên có nút copy link, ví dụ icon chain/link ở góc comment.

Khi click:

```txt
Copy: {VITE_APP_URL}/feedbacks/{feedbackId}?commentId={commentId}
```

Có thể hiển thị thêm dạng ngắn trong UI:

```txt
Copy comment link
Copy comment ID
```

Nhưng nội dung copy khuyến nghị là full permalink để user gửi vào Slack/Chat/Teams là người nhận mở được ngay.

## 11.4. Scroll đúng comment khi mở link

Flow:

```txt
1. User mở /feedbacks/:feedbackId?commentId=:commentId
2. App check quyền xem feedback bằng API backend (PermissionsService, mục 8)
3. Load feedback detail và comments
4. Tìm DOM element id="comment-{commentId}"
5. scrollIntoView({ behavior: 'smooth', block: 'center' })
6. Highlight comment trong vài giây
```

Nếu user không có quyền xem comment/feedback:

```txt
Hiển thị 403 hoặc message: Bạn không có quyền xem feedback/comment này.
```

Không nên reveal nội dung feedback/comment trong lỗi permission.

Pseudo code:

```ts
const commentId = searchParams.get('commentId');

useEffect(() => {
  if (!commentId || !commentsLoaded) return;

  const el = document.getElementById(`comment-${commentId}`);
  if (!el) return;

  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('comment-highlight');

  window.setTimeout(() => {
    el.classList.remove('comment-highlight');
  }, 3000);
}, [commentId, commentsLoaded]);
```

CSS gợi ý:

```css
.comment-highlight {
  outline: 2px solid #f0c36d;
  background: #fff8e1;
  transition: background 0.3s ease, outline 0.3s ease;
}
```

---

## 12. Clipboard image paste flow

```txt
1. User paste ảnh vào comment box
2. React bắt sự kiện onPaste
3. Kiểm tra clipboard có file image không
4. Upload file lên backend (multipart/form-data), backend forward lên Supabase Storage
5. Lưu metadata vào bảng attachments
6. Render preview ảnh trong comment
```

Pseudo flow frontend:

```ts
const handlePaste = async (event: ClipboardEvent) => {
  const items = event.clipboardData?.items;
  if (!items) return;

  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (!file) return;

      // upload file lên NestJS backend (multipart/form-data)
      // backend upload lên Supabase Storage, trả về attachment metadata
      // show preview
    }
  }
};
```

---

## 13. Storage cleanup plan

## 13.1. Mục tiêu

Có chức năng xóa ảnh lưu trong storage theo khoảng thời gian để giảm dung lượng.

Ví dụ:

```txt
- Xóa ảnh cũ hơn 30 ngày
- Xóa ảnh cũ hơn 90 ngày
- Xóa ảnh của feedback đã closed sau 60 ngày
- Xóa ảnh trong khoảng ngày A → ngày B
```

## 13.2. Nguyên tắc xóa

Khi xóa ảnh cần làm đủ 2 bước:

```txt
1. Xóa file thật trong storage (backend gọi Supabase Storage API)
2. Update deleted_at trong bảng attachments
```

Không nên chỉ xóa record database vì file thật vẫn tồn tại và vẫn tốn dung lượng.

## 13.3. Cleanup bằng UI admin

Trang `/admin/storage-cleanup` cho reviewer, gọi API backend (`StorageCleanupController`):

- Chọn provider:
  - Supabase Storage
  - Cloudflare R2
- Chọn điều kiện:
  - Cũ hơn X ngày.
  - Theo khoảng ngày.
  - Theo feedback status.
- Preview danh sách file sẽ xóa.
- Confirm xóa.
- Ghi log kết quả.

## 13.4. Cleanup tự động khi dùng R2

Cloudflare R2 có Object Lifecycle, có thể cấu hình rule để tự động xử lý object theo vòng đời.

Gợi ý folder/prefix:

```txt
temp/
feedback-attachments/
closed-feedback/
```

Gợi ý lifecycle:

```txt
temp/*                 → xóa sau 7 ngày
closed-feedback/*      → xóa sau 90 ngày
feedback-attachments/* → giữ lâu hơn hoặc xóa sau 180 ngày
```

---

## 14. Cloudflare R2 upload architecture sau này

Không nên để R2 access key/secret key ở frontend.

Flow đúng:

```txt
React App
  ↓ request presigned upload URL
NestJS Backend
  ↓ tạo signed URL bằng R2 access key (chỉ nằm ở backend)
Cloudflare R2
  ↓
PostgreSQL (Supabase) lưu metadata attachment
```

Flow chi tiết:

```txt
1. User paste ảnh
2. React gọi POST /attachments/presign-upload
3. Backend kiểm tra user có quyền upload vào feedback này không (PermissionsService)
4. Backend trả về signed URL
5. React PUT file lên R2 bằng signed URL
6. React gọi backend để lưu metadata attachment vào DB
7. Comment hiển thị ảnh
```

---

## 15. Environment variables dự kiến

```env
# ===== Backend (NestJS, .env) =====
PORT=3000
NODE_ENV=production
CORS_ORIGIN=

# Database
DATABASE_URL=  # connection string Postgres của Supabase

# Auth/JWT
JWT_SECRET=
JWT_EXPIRES_IN=
COOKIE_SECRET=
MAX_FAILED_LOGIN_ATTEMPTS=5

# App Access Gate
APP_GATE_PASSWORD_HASH=

# Supabase Storage (chỉ dùng cho file, không dùng Auth/RLS/Realtime)
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=

# Khi chuyển sang Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=

# Khi dùng OneSignal
ONESIGNAL_APP_ID=
ONESIGNAL_API_KEY=

# ===== Frontend (Vite, .env) =====
VITE_API_BASE_URL=
VITE_APP_URL=
```

Lưu ý:

- Biến bắt đầu bằng `VITE_` sẽ được expose ra frontend — không đặt secret ở đây.
- Toàn bộ secret (JWT secret, Supabase service role key, R2 keys) chỉ nằm trong `.env`/biến môi trường của backend (Render dashboard), không bao giờ đưa vào frontend.

---

## 16. Folder structure đề xuất

```txt
backend/
  src/
    main.ts
    app.module.ts
    common/
      guards/
        auth.guard.ts
        roles.guard.ts
        feedback-access.guard.ts
      decorators/
      filters/
    modules/
      auth/
        auth.controller.ts
        auth.service.ts
        auth.module.ts
        strategies/jwt.strategy.ts
      users/
        users.controller.ts
        users.service.ts
        users.module.ts
      feedbacks/
      issues/
      repositories/
      comments/
      attachments/
        attachments.controller.ts
        attachments.service.ts
        storage/
          storage.abstraction.ts
          supabase-storage.provider.ts
          r2-storage.provider.ts
      notifications/
        notifications.gateway.ts
        notifications.service.ts
      permissions/
        permissions.service.ts
      admin/
        storage-cleanup/
  prisma/
    schema.prisma
    seed.ts
    migrations/
  scripts/
    generate-app-gate-password-hash.ts
  .env

front/
  src/
    app/
    components/
    features/
    hooks/
    lib/
      axios.ts
    pages/
      GatePage.tsx
      LoginPage.tsx
      ForcePasswordChangePage.tsx
      DashboardPage.tsx
      FeedbackListPage.tsx
      FeedbackDetailPage.tsx
      FeedbackCreatePage.tsx
      DeveloperListPage.tsx
      StorageCleanupPage.tsx
    types/
```

---

## 17. Development phases

## Phase 1 — Setup nền tảng

- Khởi tạo NestJS project.
- Kết nối Prisma với Postgres của Supabase.
- Khởi tạo `prisma/schema.prisma` theo mục 7.
- Setup CORS cho phép frontend gọi API kèm cookie.
- Deploy thử "Hello API" lên Render.

## Phase 2 — Security Gate, Auth & Role

- Tạo `AuthModule` (gate, login, logout, me).
- Tạo script generate hash cho App Access Password.
- Lưu gate/session bằng cookie `HttpOnly`.
- Tạo bảng `profiles` với `password_hash`, `account_status`, `failed_login_count`, `must_change_password`.
- Tạo role `reviewer` / `developer` + `RolesGuard`.
- Login bằng username/password, hash bằng argon2/bcrypt.
- Lock account sau 5 lần sai.
- Seed initial Reviewer account `HV0035` (Prisma seed).
- Tạo route guard phía frontend theo role.

## Phase 2.5 — User Management

- Tạo `UsersModule` với endpoint tạo/list/unlock user.
- Tạo trang `/admin/users`, `/admin/users/new`.
- Reviewer tạo user developer/reviewer.
- Password mặc định khi tạo user: `Hivelab123@`.
- Set `must_change_password = true` cho user mới.
- Tạo chức năng unlock account cho Reviewer.
- Tạo trang `/settings/account` cho mọi user.
- User đổi mật khẩu, avatar, name.
- Không cho đổi username.
- Ghi audit log cho thao tác tạo/unlock/reset.

## Phase 3 — Feedback core

- Tạo bảng repositories/issues/feedbacks/feedback_assignees (Prisma).
- Tạo `FeedbacksModule`, `IssuesModule`, `RepositoriesModule`.
- Tạo trang list feedback, trang detail feedback.
- Tạo form tạo feedback.
- Assign developer vào feedback.
- Tạo `PermissionsService` + `FeedbackAccessGuard` (mục 8).
- Tạo `permission_settings` cho developer visibility mode.

## Phase 4 — Comment & Attachment

- Tạo bảng comments/attachments (Prisma).
- Tạo `CommentsModule`, `AttachmentsModule`.
- Tạo comment box Markdown đơn giản.
- Tạo tab Write/Preview.
- Render Markdown bằng react-markdown.
- Style inline backtick thành highlight.
- Tạo copy comment link/comment ID.
- Mở comment permalink thì scroll đúng comment.
- Hỗ trợ paste ảnh từ clipboard.
- Upload ảnh: frontend gửi multipart lên backend, backend đẩy vào Supabase Storage.
- Preview ảnh trong comment.

## Phase 5 — Notification

- Tạo bảng notifications (Prisma).
- Tạo `NotificationsGateway` (WebSocket) + `NotificationsService`.
- Hiển thị badge notification.
- Thêm trạng thái read/unread.

## Phase 6 — Storage cleanup

- Tạo `StorageCleanupController` (admin).
- Tạo trang admin storage cleanup.
- Query attachment theo khoảng thời gian.
- Xóa file thật trong Supabase Storage.
- Update `deleted_at` trong database.

## Phase 7 — R2 migration khi cần

- Tạo Cloudflare R2 bucket.
- Tạo `r2-storage.provider.ts` implement cùng interface với `supabase-storage.provider.ts`.
- Thêm provider `r2`.
- Attachment mới upload vào R2.
- Attachment cũ có thể giữ ở Supabase Storage hoặc migrate dần.

## Phase 8 — Browser Push Notification

- Chọn OneSignal hoặc Web Push API.
- Thêm button bật notification.
- Lưu push subscription.
- Gửi push khi có assign/comment/mention mới.

---

## 18. Free tier / cost note

Các free tier có thể thay đổi theo thời gian, cần kiểm tra lại trước khi triển khai production.

Thông tin tham khảo tại thời điểm lập plan:

- Render free tier: web service tự ngủ sau ~15 phút không traffic (cold start khi có request mới); free PostgreSQL bị xoá sau 30 ngày nếu không nâng cấp — không dùng cho DB thật; disk là ephemeral.
- Cloudflare R2 có free tier cho Standard storage gồm 10 GB-month/tháng, 1 triệu Class A operations/tháng, 10 triệu Class B operations/tháng, egress ra Internet miễn phí.
- Cloudflare R2 có Object Lifecycle để cấu hình rule theo vòng đời object.
- Cloudflare Pages hỗ trợ deploy React/Vite app với build command và output directory.
- Supabase free tier cung cấp Postgres và Storage không giới hạn thời gian (kiểm tra lại giới hạn dung lượng/băng thông khi triển khai thật).
- OneSignal có free web push theo giới hạn gói hiện tại.

---

## 19. Quyết định kỹ thuật đã chốt

```txt
Backend dùng NestJS, tự host trên Render (free tier ban đầu).
Database dùng Postgres của Supabase (chỉ qua connection string, không dùng Supabase Auth/RLS/Realtime).
Auth (JWT/cookie/hash password/lock-unlock) tự triển khai trong NestJS, không phụ thuộc BaaS.
Phân quyền reviewer/developer bằng NestJS Guards + PermissionsService, không dùng RLS.
Notification realtime dùng NestJS WebSocket Gateway (Socket.IO).
Frontend deploy bằng Cloudflare Pages (static SPA), gọi REST API backend qua axios.
MVP dùng Supabase Storage để lưu ảnh.
Thiết kế database sẵn storage_provider để sau này chuyển sang R2.
Khi ảnh nhiều, dùng Cloudflare R2 thay vì Cloudinary.
Cloudinary chỉ dùng nếu cần xử lý ảnh nâng cao.
Browser push notification để giai đoạn sau.
Comment editor dùng custom Markdown textarea + react-markdown, không dùng rich text editor nặng ở MVP.
Mỗi comment có permalink để copy và scroll đúng comment khi mở link.
Developer visibility mặc định là assigned_only nhưng có setting để đổi sau này.
Login bằng username/password; username không cho đổi sau khi tạo.
JWT/session lưu bằng HttpOnly cookie do backend phát hành.
Không có public sign-up; Reviewer tạo tài khoản cho developer/reviewer khác.
Lock account sau 5 lần đăng nhập sai; Reviewer mở khóa.
Initial Reviewer: username HV0035, email dotam@hivelab.com, default password Hivelab123@.
```

---

## 20. Checklist khởi tạo dự án

- [ ] Tạo repo Git cho backend.
- [ ] Khởi tạo NestJS project.
- [ ] Cài Prisma, kết nối `DATABASE_URL` tới Postgres của Supabase.
- [ ] Tạo `prisma/schema.prisma` theo mục 7.
- [ ] Tạo bảng `profiles` với `password_hash`.
- [ ] Tạo `AuthModule` (gate, login, logout, me) + `AuthGuard`/`RolesGuard`.
- [ ] Tạo App Access Gate `/gate` (frontend) + endpoint verify ở backend.
- [ ] Lưu cookie `app_gate_token` bằng HttpOnly/Secure/SameSite.
- [ ] Tạo script generate hash cho App Access Password.
- [ ] Tạo login endpoint `POST /auth/login`.
- [ ] Seed initial Reviewer account `HV0035` bằng Prisma seed.
- [ ] Tạo lock account sau 5 lần login sai.
- [ ] Tạo unlock account cho Reviewer.
- [ ] Tạo trang `/admin/users/new`.
- [ ] Tạo trang `/settings/account`.
- [ ] Bắt buộc user đổi password lần đầu nếu dùng mật khẩu mặc định.
- [ ] Deploy backend lên Render.
- [ ] Deploy frontend lên Cloudflare Pages.
- [ ] Set env vars trên Render (backend) và Cloudflare Pages (frontend).
- [ ] Tạo database schema feedback (repositories/issues/feedbacks/feedback_assignees).
- [ ] Tạo `PermissionsService` + `FeedbackAccessGuard` cho reviewer/developer.
- [ ] Tạo `permission_settings` cho developer visibility.
- [ ] Làm trang login.
- [ ] Làm trang feedback list.
- [ ] Làm trang feedback detail.
- [ ] Làm comment editor Markdown.
- [ ] Làm Preview tab cho comment.
- [ ] Style inline backtick thành highlight.
- [ ] Làm copy comment link/comment ID.
- [ ] Làm scroll đến comment khi mở permalink.
- [ ] Làm paste image upload (frontend → backend → Supabase Storage).
- [ ] Làm notification trong app (WebSocket Gateway).
- [ ] Làm storage cleanup.

---

## 21. Ghi chú triển khai

- Không nên hard-code domain deploy trong code. Dùng env `VITE_APP_URL` (frontend) và `CORS_ORIGIN` (backend).
- Không đưa secret key vào frontend.
- Không hard-code App Access Password trong React hoặc NestJS source.
- `JWT_SECRET`, `COOKIE_SECRET`, `APP_GATE_PASSWORD_HASH`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` chỉ nằm trong biến môi trường backend (Render dashboard/.env), không commit vào repo.
- Không để logic phân quyền chỉ ở React UI — luôn kiểm tra lại ở NestJS Guard/service.
- Attachment cần lưu metadata trong database để dễ query, xóa, migrate storage.
- Khi chuyển từ Supabase Storage sang R2, backend nên gọi qua abstraction layer, ví dụ `uploadAttachment()`, thay vì gọi trực tiếp provider ở nhiều nơi.

Comment editor note:

- Lưu comment dạng raw Markdown trong `comments.body`.
- Render bằng `react-markdown` + `remark-gfm` + `rehype-sanitize`.
- Với cú pháp backtick, style inline `<code>` để tạo cảm giác highlight.
- Không render HTML tự do từ user nếu chưa sanitize.

Ví dụ abstraction (backend, NestJS service):

```ts
// AttachmentsService
async uploadAttachment(file: Express.Multer.File, context: UploadContext) {
  if (this.config.storageProvider === 'supabase') {
    return this.supabaseStorageProvider.upload(file, context);
  }

  if (this.config.storageProvider === 'r2') {
    return this.r2StorageProvider.upload(file, context);
  }

  throw new Error('Unsupported storage provider');
}
```

---

## 22. Open questions cần chốt

Các điểm đã chốt:

```txt
- Backend dùng NestJS, tự host trên Render free tier.
- Database dùng Postgres của Supabase (không dùng Supabase Auth/RLS/Realtime).
- File storage dùng Supabase Storage, sau này chuyển sang Cloudflare R2 khi cần.
- Auth/phân quyền/realtime tự triển khai trong NestJS.
- Initial Reviewer username: HV0035
- Initial Reviewer email: dotam@hivelab.com
- Initial Reviewer password tạm thời: Hivelab123@
- Initial Reviewer role: reviewer
- App Access Password: dùng chung toàn team
- App Access Password thay đổi bằng DB khi cần, nhưng DB chỉ lưu hash
- Khi đổi App Access Password phải dùng script generate hash trước
- Account bị khóa sau 5 lần sai: chỉ Reviewer mở khóa
- Không tự động unlock ở MVP
- Không có public sign-up; chỉ Reviewer tạo tài khoản mới
- Reviewer và Developer đều có quyền quản lý profile cá nhân nhưng không được đổi username
```

Các điểm còn cần chốt sau:

1. **Giá trị App Access Password ban đầu là gì?**
   Hiện mới chốt là dùng chung toàn team. Cần quyết định password cụ thể khi triển khai thật. Không nên ghi password thật vào repo public/private nếu không cần.

2. **Có cần tạo UI đổi App Access Password không?**
   Hiện yêu cầu là có thể tự vào DB để đổi bằng cách update hash. MVP chỉ cần script generate hash. Nếu sau này muốn tiện hơn, có thể làm trang Reviewer-only để đổi App Access Password và tự generate hash.

3. **Developer có được tạo feedback mới không?**
   Hiện MVP mặc định developer chỉ comment/xử lý feedback được assign. Nếu muốn developer tự tạo feedback, cần bổ sung quyền và route riêng.

---

## 23. Ý kiến phản biện cần xem xét

1. **App Gate + Login là 2 lớp password, có thể gây phiền cho user.**
   Nếu vẫn muốn App Gate, nên set cookie có thời hạn hợp lý để user không phải nhập quá nhiều lần.

2. **Khóa account sau 5 lần sai có thể bị lạm dụng.**
   Người khác biết username có thể cố tình nhập sai để khóa tài khoản developer. Nên bổ sung rate limit theo IP/user-agent (NestJS Throttler) và log login attempts.

3. **Mật khẩu mặc định nên chỉ dùng một lần.**
   `Hivelab123@` nên được coi là password tạm thời. Bắt buộc đổi mật khẩu lần đầu là rất nên có.

4. **Tự triển khai auth (thay vì dùng Auth-as-a-service) đồng nghĩa tự chịu trách nhiệm về bảo mật.**
   Hash password đúng chuẩn (argon2/bcrypt với salt), ký JWT với secret đủ mạnh, và không log password ở bất kỳ đâu là bắt buộc.

5. **Username login cần chống user enumeration.**
   Khi login sai, không nên báo rõ `username không tồn tại` hay `password sai`. Nên dùng message chung: `Thông tin đăng nhập không đúng hoặc tài khoản không khả dụng.`

---

## 24. Tham khảo tool có sẵn / miễn phí thay thế

Có một số công cụ miễn phí hoặc open-source có thể dùng gần giống một phần nhu cầu của dự án, nhưng hiện chưa có công cụ nào match hoàn toàn các yêu cầu đã chốt như: App Access Gate riêng, login username/password bằng cookie HttpOnly, lock account theo rule riêng, Reviewer tự tạo account, Developer chỉ xem feedback của chính mình theo permission riêng, comment permalink, paste ảnh và storage cleanup theo rule riêng.

| Tool | Có thể dùng để làm gì | Điểm mạnh | Điểm chưa khớp với yêu cầu hiện tại |
|---|---|---|---|
| GitLab Issues/Issue Boards | Tạo project feedback riêng, mỗi feedback là một issue | Gần workflow dev nhất, có issue/comment/mention/Markdown | Nếu dùng GitLab.com Free có giới hạn user với private namespace; quyền Developer chỉ xem feedback của chính mình khó custom đúng như app riêng |
| Jira Free | Quản lý issue/task/comment/attachment | Mạnh về workflow issue, phù hợp team nhỏ | Free giới hạn user/storage; custom permission nâng cao có thể hạn chế so với yêu cầu riêng |
| Trello Free | Mỗi feedback là một card, comment trong card | Dễ dùng, rất nhanh để thử workflow | Permission chủ yếu theo board/workspace, khó bắt Developer chỉ xem card của mình |
| ClickUp Free | Task/comment/kanban/docs | Nhiều tính năng, có task/comment/board | Free storage thấp; quyền theo từng developer có thể không đúng ý nếu muốn chặt |
| Plane self-hosted | Issue/project management giống Linear/Jira | Open-source, tự host được, hợp dev workflow | Cần tự vận hành; quyền/account/storage cleanup vẫn có thể không đúng 100% |
| Taiga self-hosted | Agile/Kanban/Scrum task management | Open-source, miễn phí nếu tự host | Ít giống MR/comment permalink hơn, cần tự host |
| OpenProject Community | Project/task/work package management | Open-source, free Community edition | Nặng hơn nhu cầu MVP, cần tự host/vận hành |
| Notion database | Feedback board đơn giản | Dễ setup, dễ dùng cho non-dev | Permission/comment/storage/security không match yêu cầu custom |

Kết luận:

```txt
Nếu chỉ cần thử workflow nhanh trong 1-2 ngày:
- Trello hoặc ClickUp là nhanh nhất.

Nếu muốn gần dev workflow nhất và chấp nhận giới hạn của nền tảng:
- GitLab Issues/Issue Boards là lựa chọn nên thử trước.

Nếu muốn free nhưng tự host và có nhiều quyền kiểm soát hơn:
- Plane, Taiga hoặc OpenProject.

Nếu muốn đúng các yêu cầu đã chốt về security, role, storage, comment permalink và quyền Developer:
- Vẫn nên build app riêng bằng React + NestJS + Supabase (Postgres/Storage).
```

Ghi chú: danh sách này chỉ để tham khảo/so sánh. Khi chọn tool thật, cần kiểm tra lại free tier, giới hạn user, storage, attachment và permission tại thời điểm triển khai.

---

## 24. Tên dự án gợi ý

Một vài tên tạm cho repo/app:

```txt
issue-feedback-tracker
mr-like-feedback-app
review-feedback-hub
dev-feedback-board
issue-review-board
```

Tên khuyên dùng:

```txt
issue-feedback-tracker
```

---

## 25. Nguồn tham khảo kỹ thuật

Các thông tin này cần kiểm tra lại trước khi triển khai production vì free tier và API có thể thay đổi theo thời gian.

- NestJS docs: https://docs.nestjs.com/
- NestJS Guards: https://docs.nestjs.com/guards
- NestJS WebSockets (Gateway): https://docs.nestjs.com/websockets/gateways
- Passport JWT strategy: https://docs.nestjs.com/recipes/passport
- Prisma docs: https://www.prisma.io/docs
- React Markdown: https://github.com/remarkjs/react-markdown
- react-markdown demo/docs: https://remarkjs.github.io/react-markdown/
- @uiw/react-md-editor: https://uiwjs.github.io/react-md-editor/
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Cloudflare R2 Object Lifecycle: https://developers.cloudflare.com/r2/buckets/object-lifecycles/
- Cloudflare Pages build configuration: https://developers.cloudflare.com/pages/configuration/build-configuration/
- Supabase Storage access control: https://supabase.com/docs/guides/storage/security/access-control
- Render free tier limits: https://render.com/docs/free
