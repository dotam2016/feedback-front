import { api } from '@/lib/axios'
import type {
  CreateFeedbackPayload,
  Feedback,
  FeedbackListParams,
  UpdateFeedbackPayload,
} from '@/types/feedback'

export const feedbackService = {
  async list(params: FeedbackListParams): Promise<Feedback[]> {
    const { data } = await api.get<Feedback[]>('/feedbacks', { params })
    return data
  },

  async getById(id: string): Promise<Feedback> {
    const { data } = await api.get<Feedback>(`/feedbacks/${id}`)
    return data
  },

  async create(payload: CreateFeedbackPayload): Promise<Feedback> {
    const { data } = await api.post<Feedback>('/feedbacks', payload)
    return data
  },

  async update(id: string, payload: UpdateFeedbackPayload): Promise<Feedback> {
    const { data } = await api.patch<Feedback>(`/feedbacks/${id}`, payload)
    return data
  },

  async assignDeveloper(feedbackId: string, developerId: string): Promise<void> {
    await api.post(`/feedbacks/${feedbackId}/assignees`, { developerId })
  },

  async unassignDeveloper(feedbackId: string, developerId: string): Promise<void> {
    await api.delete(`/feedbacks/${feedbackId}/assignees/${developerId}`)
  },
}
