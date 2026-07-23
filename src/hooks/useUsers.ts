import { useQuery } from '@tanstack/react-query'
import { userService } from '@/services/user.service'
import type { ApiErrorBody } from '@/lib/axios'
import type { User } from '@/types/user'

export function useUsersQuery() {
  return useQuery<User[], ApiErrorBody>({
    queryKey: ['users'],
    queryFn: userService.list,
  })
}
