import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'
import { GatePage } from '@/pages/gate'
import { ForcePasswordChangePage } from '@/pages/force-password-change'
import { FeedbacksPage } from '@/pages/feedbacks'
import { FeedbackCreatePage } from '@/pages/feedback-create'
import { FeedbackDetailPage } from '@/pages/feedback-detail'
import { AuthGate } from '@/routes/AuthGate'
import { RequireFullAuth } from '@/routes/RequireFullAuth'
import { PATHS } from '@/routes/paths'

export const router = createBrowserRouter([
  {
    element: <AuthGate />,
    children: [
      { path: PATHS.gate, element: <GatePage /> },
      { path: PATHS.login, element: <LoginPage /> },
      { path: PATHS.forcePasswordChange, element: <ForcePasswordChangePage /> },
      {
        element: <RequireFullAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              // Child paths are relative to the parent route, unlike PATHS (used for absolute navigation).
              { index: true, element: <Navigate to={PATHS.dashboard} replace /> },
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'feedbacks/new', element: <FeedbackCreatePage /> },
              { path: 'feedbacks', element: <FeedbacksPage /> },
              { path: 'feedbacks/:feedbackId', element: <FeedbackDetailPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to={PATHS.dashboard} replace /> },
    ],
  },
])
