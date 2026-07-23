import { api } from '@/lib/axios'
import type { Feedback, FeedbackListParams } from '@/types/feedback'

export const feedbackService = {
  async list(params: FeedbackListParams): Promise<Feedback[]> {
    const { data } = await api.get<Feedback[]>('/feedbacks', { params })
    return data
  },
}
