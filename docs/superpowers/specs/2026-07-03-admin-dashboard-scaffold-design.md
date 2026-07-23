# Admin Dashboard Scaffold — Design

## Mục tiêu

Scaffold một dự án React admin dashboard boilerplate trực tiếp tại thư mục gốc
`template-admin-react` (không tạo thư mục con lồng bên trong), dùng pnpm.

## Tech stack

- **Core:** react, typescript, vite, react-router-dom
- **UI:** tailwindcss, shadcn/ui, lucide-react, tailwind-merge
- **Form:** react-hook-form, zod, @hookform/resolvers
- **Data:** @tanstack/react-query, axios
- **Table:** @tanstack/react-table
- **Editor:** ckeditor5
- **Utils:** date-fns
- **State:** zustand
- **Quality:** eslint, prettier

## Cấu trúc thư mục

```
template-admin-react/
├── src/
│   ├── assets/
│   ├── components/       # shared UI components (bao gồm shadcn/ui trong components/ui)
│   ├── features/         # từng module nghiệp vụ (ví dụ: users, dashboard...)
│   ├── hooks/
│   ├── layouts/
│   ├── lib/              # axios instance, query client, ckeditor config...
│   ├── pages/
│   ├── routes/           # react-router-dom config
│   ├── services/         # API call functions theo module (axios-based)
│   ├── stores/           # zustand stores
│   ├── types/
│   └── main.tsx / App.tsx
├── index.html
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig*.json
├── eslint.config.js
├── .prettierrc
└── SETUP.md              # tài liệu ghi lại quá trình install/cấu hình
```

## Các bước triển khai

1. Scaffold Vite + React + TS trực tiếp vào thư mục hiện tại (`pnpm create vite@latest .`)
2. Cài đặt toàn bộ dependencies theo tech stack ở trên
3. Cấu hình Tailwind CSS + khởi tạo shadcn/ui (alias `@/`, `components.json`)
4. Cấu hình ESLint + Prettier
5. Tạo cấu trúc thư mục cơ bản (bao gồm `services/`) + router mẫu, query client,
   zustand store mẫu, một service mẫu gọi API để verify mọi thứ hoạt động
6. Chạy `pnpm dev` để xác nhận dev server chạy được
7. Viết `SETUP.md` ghi lại toàn bộ quá trình cài đặt

## Ghi chú

- Thư mục hiện chưa phải git repository — bỏ qua bước commit spec vào git;
  file spec vẫn được lưu lại tại đường dẫn này để tham khảo.
