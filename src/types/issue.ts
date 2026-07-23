export interface Issue {
  id: string
  repoId: string
  issueUrl: string
  issueTitle: string
  issueIid: string
  issueCreatedAt: string | null
  issueStatus: string
  createdAt: string
  updatedAt: string
}
