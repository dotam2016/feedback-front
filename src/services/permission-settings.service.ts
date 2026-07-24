import { api } from '@/lib/axios'
import type { PermissionSettings } from '@/types/permission-settings'

export const permissionSettingsService = {
  async get(): Promise<PermissionSettings> {
    const { data } = await api.get<PermissionSettings>('/settings/permissions')
    return data
  },
}
