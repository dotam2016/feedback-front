export const PATHS = {
  gate: '/gate',
  login: '/login',
  forcePasswordChange: '/force-password-change',
  dashboard: '/dashboard',
  feedbacks: '/feedbacks',
  feedbackDetail: (id: string) => `/feedbacks/${id}`,
} as const
