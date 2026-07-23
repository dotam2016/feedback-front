export const PATHS = {
  gate: '/gate',
  login: '/login',
  forcePasswordChange: '/force-password-change',
  dashboard: '/dashboard',
  feedbacks: '/feedbacks',
  feedbackCreate: '/feedbacks/new',
  feedbackDetail: (id: string) => `/feedbacks/${id}`,
} as const
