import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from './server'

describe('msw test server', () => {
  it('intercepts requests made through the shared axios instance', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/__msw_smoke_check`, () =>
        HttpResponse.json({ ok: true }),
      ),
    )

    const { data } = await api.get('/__msw_smoke_check')

    expect(data).toEqual({ ok: true })
  })
})
