import { api } from '@/lib/axios'
import type { ChangePasswordPayload } from '@/types/auth'

export const accountService = {
  async changeMyPassword(payload: ChangePasswordPayload): Promise<void> {
    await api.post('/users/me/change-password', payload)
  },
}
