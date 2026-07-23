# Setup Notes

Ghi lại quá trình khởi tạo dự án `template-admin-react` để tham khảo sau này.

## Package manager

Dự án dùng **pnpm** (không dùng npm/yarn). Cài dependencies bằng:

```bash
pnpm install
```

## Tech stack đã cài đặt

| Nhóm    | Package                                                                    |
| ------- | --------------------------------------------------------------------------- |
| Core    | react, react-dom, typescript, vite, react-router-dom                        |
| UI      | tailwindcss, @tailwindcss/vite, shadcn/ui (radix-ui), lucide-react, tailwind-merge, class-variance-authority, clsx |
| Form    | react-hook-form, zod, @hookform/resolvers                                   |
| Data    | @tanstack/react-query, axios                                                |
| Table   | @tanstack/react-table                                                       |
| Editor  | ckeditor5                                                                    |
| Utils   | date-fns                                                                     |
| State   | zustand                                                                      |
| Quality | eslint, prettier                                                             |

Xem version chính xác trong `package.json`.

## Các bước đã thực hiện

1. Scaffold Vite + React + TypeScript trực tiếp tại thư mục gốc:
   ```bash
   pnpm create vite@latest . --template react-ts
   pnpm install
   ```
2. Cài đặt toàn bộ dependencies runtime:
   ```bash
   pnpm add react-router-dom tailwindcss @tailwindcss/vite lucide-react \
     tailwind-merge clsx react-hook-form zod @hookform/resolvers \
     @tanstack/react-query axios @tanstack/react-table ckeditor5 \
     date-fns zustand class-variance-authority
   ```
3. Gỡ `oxlint` (linter mặc định của template Vite mới) và cài eslint + prettier:
   ```bash
   pnpm remove oxlint
   pnpm add -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks \
     eslint-plugin-react-refresh globals prettier eslint-config-prettier
   ```
   `eslint-config-prettier` được dùng để tắt các rule ESLint xung đột với
   Prettier — Prettier chạy độc lập qua lệnh `pnpm format`, không chạy như một
   ESLint rule.
4. Thêm alias import `@/` trỏ về `src/` trong `tsconfig.json`, `tsconfig.app.json`
   và `vite.config.ts`.
5. Khởi tạo shadcn/ui (style "Nova", base "radix"):
   ```bash
   pnpm dlx shadcn@latest init -t vite -y -b radix -p nova
   pnpm dlx shadcn@latest add button input label dialog table card
   ```
   Lệnh `init` tự động cấu hình Tailwind v4 (`src/index.css`), tạo
   `components.json`, `src/lib/utils.ts` (hàm `cn()`), và thêm các dependency
   liên quan (`radix-ui`, `tw-animate-css`, `@fontsource-variable/geist`,
   `shadcn` CLI).
6. Tạo cấu trúc thư mục trong `src/`:
   ```
   src/
   ├── assets/
   ├── components/       # shared UI components (components/ui chứa shadcn/ui)
   ├── features/         # module nghiệp vụ (vd: features/users)
   ├── hooks/
   ├── layouts/          # AppLayout (sidebar + outlet)
   ├── lib/               # axios instance, react-query client, utils
   ├── pages/             # từng trang gắn với route
   ├── routes/            # cấu hình react-router-dom
   ├── services/          # hàm gọi API theo module (dùng axios)
   ├── stores/            # zustand store
   └── types/
   ```
7. Tạo ví dụ tích hợp để verify toàn bộ stack hoạt động cùng nhau:
   - `layouts/AppLayout.tsx` — sidebar điều hướng, dùng zustand
     (`stores/ui.store.ts`) để toggle collapse.
   - `pages/DashboardPage.tsx` — trang tổng quan đơn giản (shadcn Card).
   - `pages/UsersPage.tsx` — bảng dữ liệu dùng `@tanstack/react-table`, dữ liệu
     lấy qua `@tanstack/react-query` + `services/users.service.ts` (axios),
     kèm dialog "Add User" dùng `react-hook-form` + `zod`
     (`features/users/`).
   - `pages/ContentPage.tsx` + `components/CKEditorField.tsx` — ví dụ nhúng
     CKEditor5 (`ClassicEditor`) trong React bằng `useRef`/`useEffect` (dự án
     không cài `@ckeditor/ckeditor5-react` vì không có trong tech stack yêu
     cầu).
   - `routes/index.tsx` — `createBrowserRouter` với `AppLayout` làm layout gốc.
   - `main.tsx` — bọc `QueryClientProvider` + `RouterProvider`.
8. Biến môi trường: `VITE_API_BASE_URL` (xem `.env.example`). Copy thành
   `.env` khi cần trỏ tới API thật; mặc định ví dụ dùng
   `https://jsonplaceholder.typicode.com` để demo `UsersPage`.
9. Verify: `pnpm build`, `pnpm lint`, và `pnpm dev` (server chạy tại
   `http://localhost:5173`) đều chạy thành công.

## Scripts

| Script         | Mô tả                              |
| -------------- | ------------------------------------ |
| `pnpm dev`     | Chạy dev server (Vite)               |
| `pnpm build`   | Type-check (`tsc -b`) + build production |
| `pnpm preview` | Preview bản build production         |
| `pnpm lint`    | Chạy ESLint                          |
| `pnpm format`  | Format toàn bộ code bằng Prettier    |

## Ghi chú khác

- Thư mục dự án hiện **chưa phải git repository** — nếu cần version control,
  chạy `git init` và commit lần đầu.
- CKEditor5 v42+ yêu cầu `licenseKey` trong config; ví dụ trong
  `CKEditorField.tsx` dùng `licenseKey: 'GPL'` cho bản mã nguồn mở miễn phí.
- shadcn/ui dùng CSS variables (OKLCH) trong `src/index.css`, hỗ trợ dark mode
  qua class `.dark` trên phần tử gốc.
