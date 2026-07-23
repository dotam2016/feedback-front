import { api } from '@/lib/axios'
import type { CreateFeedbackPayload, Feedback, FeedbackListParams } from '@/types/feedback'

export const feedbackService = {
  async list(params: FeedbackListParams): Promise<Feedback[]> {
    const { data } = await api.get<Feedback[]>('/feedbacks', { params })
    return data
  },

  async create(payload: CreateFeedbackPayload): Promise<Feedback> {
    const { data } = await api.post<Feedback>('/feedbacks', payload)
    return data
  },
}
