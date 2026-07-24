import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { repositoryService } from './repository.service'

const REPOSITORY = {
  id: 'repo-1',
  name: 'test-repo',
  gitlabProjectUrl: null,
  description: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('repositoryService.list', () => {
  it('fetches the full repository list', async () => {
    server.use(http.get(`${api.defaults.baseURL}/repositories`, () => HttpResponse.json([REPOSITORY])))

    const repositories = await repositoryService.list()

    expect(repositories).toEqual([REPOSITORY])
  })
})

describe('repositoryService.create', () => {
  it('posts the payload and returns the created repository', async () => {
    server.use(
      http.post(`${api.defaults.baseURL}/repositories`, async ({ request }) => {
        const body = await request.json()
        expect(body).toEqual({ name: 'test-repo' })
        return HttpResponse.json(REPOSITORY, { status: 201 })
      }),
    )

    const repository = await repositoryService.create({ name: 'test-repo' })

    expect(repository).toEqual(REPOSITORY)
  })
})

describe('repositoryService.getById', () => {
  it('fetches a single repository by id', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/repositories/repo-1`, () => HttpResponse.json(REPOSITORY)),
    )

    const repository = await repositoryService.getById('repo-1')

    expect(repository).toEqual(REPOSITORY)
  })
})
