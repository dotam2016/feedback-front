import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronRight,
  Home,
  ListTodo,
  LogOut,
  MessageSquare,
  Moon,
  PanelLeft,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react'
import { useUIStore } from '@/stores/ui.store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { APP_NAME, ROLE_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useLoginProfile, useLogoutMutation, useMeQuery, useProfileQuery } from '@/hooks/useAuth'
import { useNotificationSocket, useNotificationsQuery } from '@/hooks/useNotifications'
import type { UserRole } from '@/types/auth'

interface NavItem {
  to: string
  label: string
  icon: typeof Home
  end: boolean
  /** Omit = visible to every role. */
  role?: UserRole
}

const navItems: NavItem[] = [
  { to: PATHS.dashboard, label: 'Dashboard', icon: Home, end: true },
  { to: PATHS.feedbacks, label: 'Feedbacks', icon: MessageSquare, end: false },
  { to: PATHS.issues, label: 'Issues', icon: ListTodo, end: false },
  { to: PATHS.developers, label: 'Developers', icon: Users, end: false },
  { to: PATHS.notifications, label: 'Thông báo', icon: Bell, end: false },
  { to: PATHS.settingsAccount, label: 'Tài khoản', icon: UserCog, end: false },
  { to: PATHS.settingsPermissions, label: 'Phân quyền', icon: ShieldCheck, end: false, role: 'reviewer' },
  { to: PATHS.adminUsers, label: 'Quản lý user', icon: Settings, end: false, role: 'reviewer' },
  { to: PATHS.adminStorageCleanup, label: 'Dọn storage', icon: Trash2, end: false, role: 'reviewer' },
]

function Breadcrumb() {
  const location = useLocation()
  const activeItem =
    navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) ?? navItems[0]

  return (
    <nav className="flex items-center gap-2 text-sm text-muted-foreground">
      <Home className="size-4" />
      <span>{APP_NAME}</span>
      <ChevronRight className="size-3.5" />
      <span className="font-medium text-primary uppercase">{activeItem.label}</span>
    </nav>
  )
}

/** Fades/collapses without unmounting, so the sidebar-width transition stays in sync instead of popping. */
function CollapsibleText({
  isVisible,
  className,
  children,
}: {
  isVisible: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'overflow-hidden whitespace-nowrap transition-opacity duration-200 ease-in-out',
        isVisible ? 'opacity-100 delay-100' : 'opacity-0 delay-0',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function AppLayout() {
  const navigate = useNavigate()
  const isSidebarOpen = useUIStore((state) => state.isSidebarOpen)
  const toggleSidebar = useUIStore((state) => state.toggleSidebar)
  const isDarkMode = useUIStore((state) => state.isDarkMode)
  const toggleDarkMode = useUIStore((state) => state.toggleDarkMode)
  const meQuery = useMeQuery()
  const loginProfile = useLoginProfile()
  const logoutMutation = useLogoutMutation()
  const profileQuery = useProfileQuery()
  const notificationsQuery = useNotificationsQuery()
  useNotificationSocket()
  const unreadCount = notificationsQuery.data?.filter((item) => !item.isRead).length ?? 0
  const role = meQuery.data?.role
  const visibleNavItems = navItems.filter((item) => !item.role || item.role === role)

  useEffect(() => {
    const root = document.documentElement
    // Suspend all transitions while the theme class flips, then restore them
    // on the next frame — otherwise every element's own color transition
    // fires at a slightly different time and the swap reads as a stutter.
    root.classList.add('theme-transitioning')
    root.classList.toggle('dark', isDarkMode)
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('theme-transitioning')
      })
    })
    return () => cancelAnimationFrame(raf)
  }, [isDarkMode])

  const displayName = profileQuery.data?.name ?? loginProfile.data?.name ?? ''
  const roleLabel = meQuery.data ? (ROLE_LABEL[meQuery.data.role] ?? meQuery.data.role) : ''
  const avatarInitial = (displayName || roleLabel).charAt(0).toUpperCase() || '?'

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => navigate(PATHS.login),
    })
  }

  return (
    <div className="flex min-h-svh">
      <aside
        className={cn(
          'sticky top-0 flex h-svh min-w-0 shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-in-out',
          isSidebarOpen ? 'w-64' : 'w-16',
        )}
      >
        <div className="flex h-16 flex-col justify-center px-5">
          <span className="text-xl font-bold whitespace-nowrap text-primary">{APP_NAME}</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3 py-2">
          {visibleNavItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground',
                )
              }
            >
              <Icon className="size-4 shrink-0" />
              <CollapsibleText isVisible={isSidebarOpen}>{label}</CollapsibleText>
              {to === PATHS.notifications && unreadCount > 0 && isSidebarOpen && (
                <span className="ml-auto rounded-full bg-destructive px-1.5 text-xs text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <CollapsibleText
          isVisible={isSidebarOpen}
          className="px-5 py-4 text-xs text-muted-foreground"
        >
          © {new Date().getFullYear()} {APP_NAME}
        </CollapsibleText>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleSidebar}>
              <PanelLeft className="size-4" />
            </Button>
            <NavLink to={PATHS.dashboard} className="inline-flex">
              <Button variant="ghost" size="icon">
                <Home className="size-4" />
              </Button>
            </NavLink>
            <NavLink to={PATHS.notifications} className="relative inline-flex" aria-label="Thông báo">
              <Button variant="ghost" size="icon" tabIndex={-1}>
                <Bell className="size-4" />
              </Button>
              {unreadCount > 0 && (
                <span
                  className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] leading-4 text-white"
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </NavLink>
            <Button variant="ghost" size="sm" onClick={toggleDarkMode}>
              {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
              {isDarkMode ? 'Light' : 'Dark'}
            </Button>
          </div>

          <div className="flex items-center gap-3">
            {profileQuery.data?.avatarUrl ? (
              <img
                src={profileQuery.data.avatarUrl}
                alt=""
                className="size-8 rounded-full object-cover"
              />
            ) : (
              <div className="flex size-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                {avatarInitial}
              </div>
            )}
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-medium">{displayName || roleLabel}</span>
              {displayName && <span className="text-xs text-muted-foreground">{roleLabel}</span>}
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-6">
          <Breadcrumb />
          <div className="mt-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
