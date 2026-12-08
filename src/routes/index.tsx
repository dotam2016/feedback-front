import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'
import { GatePage } from '@/pages/gate'
import { ForcePasswordChangePage } from '@/pages/force-password-change'
import { FeedbacksPage } from '@/pages/feedbacks'
import { FeedbackCreatePage } from '@/pages/feedback-create'
import { FeedbackDetailPage } from '@/pages/feedback-detail'
import { DevelopersPage } from '@/pages/developers'
import { DeveloperDetailPage } from '@/pages/developer-detail'
import { IssuesPage } from '@/pages/issues'
import { NotificationsPage } from '@/pages/notifications'
import { SettingsAccountPage } from '@/pages/settings-account'
import { SettingsPermissionsPage } from '@/pages/settings-permissions'
import { AdminUsersPage } from '@/pages/admin-users'
import { AdminUserCreatePage } from '@/pages/admin-user-create'
import { AdminUserDetailPage } from '@/pages/admin-user-detail'
import { AdminStorageCleanupPage } from '@/pages/admin-storage-cleanup'
import { CommentRedirectPage } from '@/pages/comment-redirect'
import { AuthGate } from '@/routes/AuthGate'
import { RequireFullAuth } from '@/routes/RequireFullAuth'
import { RequireRole } from '@/routes/RequireRole'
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
              { path: 'feedbacks', element: <FeedbacksPage /> },
              { path: 'feedbacks/:feedbackId', element: <FeedbackDetailPage /> },
              { path: 'issues', element: <IssuesPage /> },
              { path: 'developers', element: <DevelopersPage /> },
              { path: 'developers/:developerId', element: <DeveloperDetailPage /> },
              { path: 'comments/:commentId', element: <CommentRedirectPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'settings/account', element: <SettingsAccountPage /> },
              {
                element: <RequireRole role="reviewer" />,
                children: [
                  { path: 'feedbacks/new', element: <FeedbackCreatePage /> },
                  { path: 'settings/permissions', element: <SettingsPermissionsPage /> },
                  { path: 'admin/users', element: <AdminUsersPage /> },
                  { path: 'admin/users/new', element: <AdminUserCreatePage /> },
                  { path: 'admin/users/:userId', element: <AdminUserDetailPage /> },
                  { path: 'admin/storage-cleanup', element: <AdminStorageCleanupPage /> },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to={PATHS.dashboard} replace /> },
    ],
  },
])
