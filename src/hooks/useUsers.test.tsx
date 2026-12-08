import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/msw/server'
import { api } from '@/lib/axios'
import { useDeleteUserMutation, useUsersLookupQuery } from './useUsers'

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  }
}

describe('useUsersLookupQuery', () => {
  it('fetches resolved users for the given ids, sorted for a stable cache key', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/users/lookup`, ({ request }) => {
        const url = new URL(request.url)
        expect(url.searchParams.get('ids')).toBe('dev-1,dev-2')
        return HttpResponse.json([
          { id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null },
          { id: 'dev-2', name: 'Dev Two', role: 'developer', avatarUrl: null },
        ])
      }),
    )

    const { result } = renderHook(
      () => useUsersLookupQuery(['dev-2', 'dev-1']),
      {
        wrapper: createWrapper(),
      },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([
      { id: 'dev-1', name: 'Dev One', role: 'developer', avatarUrl: null },
      { id: 'dev-2', name: 'Dev Two', role: 'developer', avatarUrl: null },
    ])
  })

  it('does not fire a request when given an empty id list', () => {
    // Deliberately no handler registered for /users/lookup — onUnhandledRequest:
    // 'error' (src/test/setup.ts) would fail this test if a request went out.
    const { result } = renderHook(() => useUsersLookupQuery([]), {
      wrapper: createWrapper(),
    })

    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useDeleteUserMutation', () => {
  it('invalidates the users, developers and dashboard queries on success', async () => {
    server.use(
      http.delete(`${api.defaults.baseURL}/users/d1`, () =>
        HttpResponse.json({ success: true }),
      ),
    )
    const queryClient = new QueryClient()
    const keys = [['users'], ['developers'], ['dashboard']]
    keys.forEach((key) => queryClient.setQueryData(key, []))
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    const { result } = renderHook(() => useDeleteUserMutation(), { wrapper })
    result.current.mutate('d1')

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    keys.forEach((key) =>
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
    )
  })
})
