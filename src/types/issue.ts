export interface Issue {
  id: string
  repoId: string
  issueUrl: string | null
  issueTitle: string
  issueIid: string | null
  issueCreatedAt: string | null
  issueStatus: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateIssuePayload {
  repoId: string
  issueTitle: string
  issueUrl?: string
  issueIid?: string
}
