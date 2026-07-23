# Form Field States (Error / Success)

Hướng dẫn dùng trạng thái **error** và **success** cho `Input` và `Textarea`
(`src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`).

## Error

Dùng thuộc tính chuẩn `aria-invalid` (không cần prop riêng). Đây cũng là cách
`react-hook-form` / `zod` báo lỗi field.

```tsx
<Input aria-invalid={!!errors.email} {...register('email')} />
<Textarea aria-invalid={!!errors.description} {...register('description')} />
```

Khi `aria-invalid` là `true`, border và ring chuyển sang màu `destructive` (đỏ).

## Success

Dùng prop `success` (boolean).

```tsx
<Input success={isEmailValid} value={email} onChange={...} />
<Textarea success={isDescriptionValid} value={description} onChange={...} />
```

Khi `success` là `true`, border, ring và nền chuyển sang màu `success` (teal).

## Lưu ý

- Chỉ nên bật một trong hai trạng thái tại một thời điểm (đừng set cả
  `aria-invalid` và `success` cùng `true`).
- Component `Label` không tự đổi màu theo trạng thái field. Nếu muốn label đỏ/xanh
  như mockup, tự thêm class màu khi render, ví dụ:
  `<Label className={errors.email ? 'text-destructive' : success ? 'text-success' : undefined}>`.
- Màu `success`/`destructive` là design token trong `src/index.css`
  (`--success`, `--destructive`), dùng qua các class Tailwind `border-success`,
  `text-success`, `bg-success/10`, `ring-success/20`, ...
