import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { permissionSettingsService } from '@/services/permission-settings.service'
import type { ApiErrorBody } from '@/lib/axios'
import type {
  PermissionSettings,
  UpdatePermissionSettingsPayload,
} from '@/types/permission-settings'

export function usePermissionSettingsQuery() {
  return useQuery<PermissionSettings, ApiErrorBody>({
    queryKey: ['settings', 'permissions'],
    queryFn: permissionSettingsService.get,
  })
}

export function useUpdatePermissionSettingsMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    PermissionSettings,
    ApiErrorBody,
    UpdatePermissionSettingsPayload
  >({
    mutationFn: permissionSettingsService.update,
    onSuccess: (settings) =>
      queryClient.setQueryData(['settings', 'permissions'], settings),
  })
}
