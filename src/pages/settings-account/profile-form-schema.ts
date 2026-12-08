import { z } from 'zod'

export const profileFormSchema = z.object({
  name: z.string().trim().min(1, 'Tên không được để trống'),
  avatarUrl: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || URL.canParse(value),
      'Avatar phải là một URL hợp lệ',
    ),
})

export type ProfileFormValues = z.infer<typeof profileFormSchema>
