import { useQuery } from '@tanstack/react-query'
import { permissionSettingsService } from '@/services/permission-settings.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { PermissionSettings } from '@/types/permission-settings'

export function usePermissionSettingsQuery() {
  return useQuery<PermissionSettings, ApiErrorBody>({
    queryKey: ['settings', 'permissions'],
    queryFn: permissionSettingsService.get,
  })
}
