import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { userService } from '@/services/user.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { AccountStatus } from '@/types/auth'
import type { CreateUserPayload, User, UserLookup } from '@/types/user'

export function useUsersQuery(options?: {
  enabled?: boolean
  status?: AccountStatus
}) {
  return useQuery<User[], ApiErrorBody>({
    // Keep the unfiltered key as ['users'] so existing callers/invalidations are unaffected.
    queryKey: options?.status
      ? ['users', { status: options.status }]
      : ['users'],
    queryFn: () => userService.list(options?.status),
    enabled: options?.enabled,
  })
}

export function useCreateUserMutation() {
  const queryClient = useQueryClient()
  return useMutation<User, ApiErrorBody, CreateUserPayload>({
    mutationFn: userService.create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useUnlockUserMutation() {
  const queryClient = useQueryClient()
  return useMutation<User, ApiErrorBody, string>({
    mutationFn: userService.unlock,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useResetPasswordMutation() {
  const queryClient = useQueryClient()
  return useMutation<User, ApiErrorBody, string>({
    mutationFn: userService.resetPassword,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useDeleteUserMutation() {
  const queryClient = useQueryClient()
  return useMutation<{ success: boolean }, ApiErrorBody, string>({
    mutationFn: userService.remove,
    onSuccess: () => {
      // Soft-deleted accounts disappear from both the users and developers lists.
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['developers'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useUsersLookupQuery(ids: string[]) {
  const sortedIds = [...ids].sort()
  return useQuery<UserLookup[], ApiErrorBody>({
    queryKey: ['users', 'lookup', sortedIds],
    queryFn: () => userService.lookup(sortedIds),
    enabled: sortedIds.length > 0,
  })
}
