export interface Repository {
  id: string
  name: string
  gitlabProjectUrl: string | null
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateRepositoryPayload {
  name: string
  gitlabProjectUrl?: string
  description?: string
}
