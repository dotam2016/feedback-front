import { z } from 'zod'

export const feedbackEditFormSchema = z.object({
  title: z.string().min(1, 'Vui lòng nhập tiêu đề feedback'),
  description: z.string().optional(),
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
})

export type FeedbackEditFormValues = z.infer<typeof feedbackEditFormSchema>
