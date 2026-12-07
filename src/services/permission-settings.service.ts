import { api } from '@/lib/axios'
import type {
  PermissionSettings,
  UpdatePermissionSettingsPayload,
} from '@/types/permission-settings'

export const permissionSettingsService = {
  async get(): Promise<PermissionSettings> {
    const { data } = await api.get<PermissionSettings>('/settings/permissions')
    return data
  },
  async update(
    payload: UpdatePermissionSettingsPayload,
  ): Promise<PermissionSettings> {
    const { data } = await api.patch<PermissionSettings>(
      '/settings/permissions',
      payload,
    )
    return data
  },
}
