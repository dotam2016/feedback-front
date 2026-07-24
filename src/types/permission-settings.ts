export type DeveloperFeedbackVisibility = 'assigned_only' | 'same_project' | 'all_developers'

export interface PermissionSettings {
  id: string
  developerFeedbackVisibility: DeveloperFeedbackVisibility
  allowDeveloperViewDeveloperList: boolean
  allowDeveloperUpdateStatus: boolean
  updatedBy: string
  updatedAt: string
}
