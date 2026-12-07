import { z } from 'zod'

export const createUserFormSchema = z.object({
  username: z.string().trim().min(1, 'Vui lòng nhập username'),
  email: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập email')
    .email('Email không hợp lệ'),
  role: z.enum(['reviewer', 'developer']),
  name: z.string().trim().optional(),
})

export type CreateUserFormValues = z.infer<typeof createUserFormSchema>
