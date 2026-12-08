import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authService } from '@/services/auth.service'
import { userService } from '@/services/user.service'
import { accountService } from '@/services/account.service'
import { useAuthStore } from '@/stores/auth.store'
import type { ApiErrorBody } from '@/lib/axios'
import type { UpdateProfilePayload, User } from '@/types/user'
import type {
  ChangePasswordPayload,
  GatePayload,
  GateResponse,
  LoginPayload,
  LoginResponse,
  MeResponse,
} from '@/types/auth'

const ME_QUERY_KEY = ['auth', 'me'] as const
const PROFILE_QUERY_KEY = ['auth', 'profile'] as const
const SELF_QUERY_KEY = ['users', 'me'] as const

export const GATE_NOT_PASSED_MESSAGE = 'App access gate not passed.'

export function useMeQuery() {
  return useQuery<MeResponse, ApiErrorBody>({
    queryKey: ME_QUERY_KEY,
    queryFn: authService.me,
    retry: false,
    // retryOnMount (distinct from `retry`) governs whether a query with no
    // successful data yet (our case: unauthenticated → always errors, never
    // has `data`) re-fetches every time it's observed. It defaults to true,
    // which caused every render/observer touch to refire the request in an
    // infinite loop — confirmed via a real browser run. Freshness after
    // login/logout is handled explicitly via invalidateQueries/removeQueries.
    retryOnMount: false,
  })
}

/** Cache-only: populated by useLoginMutation's onSuccess. Resets to null on hard refresh (see Global Constraints). */
export function useLoginProfile() {
  return useQuery<LoginResponse | null>({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: () => Promise.resolve(null),
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

export function useGateMutation() {
  const markGatePassed = useAuthStore((state) => state.markGatePassed)

  return useMutation<GateResponse, ApiErrorBody, GatePayload>({
    mutationFn: authService.gate,
    onSuccess: () => markGatePassed(),
  })
}

export function useLoginMutation() {
  const queryClient = useQueryClient()
  const clearGatePassed = useAuthStore((state) => state.clearGatePassed)

  return useMutation<LoginResponse, ApiErrorBody, LoginPayload>({
    mutationFn: authService.login,
    onSuccess: async (data) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, data)
      // Write /auth/me straight into the cache instead of invalidateQueries(). Refetching a ME query that
      // has no data yet flips it back to `pending`, so AuthGate swaps the whole <Outlet/> for its loader,
      // unmounts LoginPage and the per-call navigate() in its mutate() options never fires (silent
      // "stays on login", always right after logout because queryClient.clear() dropped the data).
      // A failed /auth/me here rejects the mutation, so the login form shows an error instead.
      queryClient.setQueryData(ME_QUERY_KEY, await authService.me())
    },
    onError: (error) => {
      if (error.message.includes(GATE_NOT_PASSED_MESSAGE)) {
        clearGatePassed()
      }
    },
  })
}

export function useLogoutMutation() {
  const queryClient = useQueryClient()

  return useMutation<void, ApiErrorBody, void>({
    mutationFn: authService.logout,
    onSettled: () => {
      // Backend keeps the gate cookie on logout, so hasPassedGate stays true and the next login skips the gate.
      // Drop everything so the next account never sees the previous one's cached data.
      queryClient.clear()
    },
  })
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient()

  return useMutation<void, ApiErrorBody, ChangePasswordPayload>({
    mutationFn: accountService.changeMyPassword,
    onSuccess: () => {
      queryClient.setQueryData<LoginResponse | null>(PROFILE_QUERY_KEY, (current) =>
        current ? { ...current, mustChangePassword: false } : current,
      )
    },
  })
}

export function useUploadAvatarMutation() {
  const queryClient = useQueryClient()
  return useMutation<User, ApiErrorBody, File>({
    mutationFn: userService.uploadAvatar,
    onSuccess: (user) => queryClient.setQueryData(SELF_QUERY_KEY, user),
  })
}

export function useDeleteAvatarMutation() {
  const queryClient = useQueryClient()
  return useMutation<User, ApiErrorBody, void>({
    mutationFn: userService.deleteAvatar,
    onSuccess: (user) => queryClient.setQueryData(SELF_QUERY_KEY, user),
  })
}

/** Full own profile from GET /users/me — unlike useLoginProfile it survives a hard refresh. */
export function useProfileQuery() {
  const meQuery = useMeQuery()
  return useQuery<User, ApiErrorBody>({
    queryKey: SELF_QUERY_KEY,
    queryFn: userService.getMe,
    enabled: meQuery.isSuccess,
  })
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient()
  return useMutation<User, ApiErrorBody, UpdateProfilePayload>({
    mutationFn: userService.updateMe,
    onSuccess: (user) => queryClient.setQueryData(SELF_QUERY_KEY, user),
  })
}
