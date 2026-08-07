import { useQuery } from '@tanstack/react-query'
import { userService } from '@/services/user.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { User, UserLookup } from '@/types/user'

export function useUsersQuery(options?: { enabled?: boolean }) {
  return useQuery<User[], ApiErrorBody>({
    queryKey: ['users'],
    queryFn: userService.list,
    enabled: options?.enabled,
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
