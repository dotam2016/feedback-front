import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'

export const handlers = [
  http.get(`${api.defaults.baseURL}/auth/me`, () =>
    HttpResponse.json({
      type: 'session',
      sub: 'test-reviewer-id',
      role: 'reviewer',
      iat: 0,
      exp: 9999999999,
    }),
  ),
]
