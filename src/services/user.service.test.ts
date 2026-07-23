import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { userService } from './user.service'

const USER = {
  id: 'u1',
  username: 'dev1',
  email: 'dev1@example.com',
  name: 'Dev One',
  role: 'developer',
  accountStatus: 'active',
  avatarUrl: null,
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
}

describe('userService.list', () => {
  it('fetches the full user list', async () => {
    server.use(http.get(`${api.defaults.baseURL}/users`, () => HttpResponse.json([USER])))

    const users = await userService.list()

    expect(users).toEqual([USER])
  })
})
