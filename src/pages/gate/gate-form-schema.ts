import { z } from 'zod'

export const gateFormSchema = z.object({
  password: z.string().min(1, 'Vui lòng nhập mật khẩu truy cập'),
})

export type GateFormValues = z.infer<typeof gateFormSchema>
