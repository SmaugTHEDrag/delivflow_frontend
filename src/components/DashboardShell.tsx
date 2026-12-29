import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { Bell, Copy, FolderKanban, LayoutDashboard, LogOut, Menu, Settings, UserRound, Users, X } from 'lucide-react'
import { useGetProjectQuery, useListWorkspacesQuery } from '@/features/workspaces/workspaceApi'
import { useGetCurrentUserQuery, useLogoutMutation } from '@/features/auth/authApi'
import { IS_CLERK_AUTH } from '@/features/auth/authConfig'
import { signOutClerk } from '@/features/auth/clerkTokenBridge'
import { setUnauthenticated } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import { useAppDispatch } from '@/app/hooks'
import {
  useGetUnreadNotificationsQuery,
  useListNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '@/features/workspaces/deliverableApi'
import ContextualTooltip from '@/features/onboarding/ContextualTooltip'
import {
  OnboardingChecklistTrigger,
  OnboardingExperience,
} from '@/features/onboarding/GettingStartedChecklist'

function DashboardShell() {
  const { workspaceId, projectId } = useParams()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const {
    currentData: workspaces,
    isLoading: workspacesLoading,
    isError: workspacesError,
    refetch: refetchWorkspaces,
  } = useListWorkspacesQuery()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: project } = useGetProjectQuery(
    { workspaceId: workspaceId ?? '', projectId: projectId ?? '' },
    { skip: !workspaceId || !projectId },
  )
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation()
  const { data: notificationSummary } = useGetUnreadNotificationsQuery(undefined, { pollingInterval: 30000 })
  const {
    data: notifications = [],
    isLoading: notificationsLoading,
    isError: notificationsError,
    refetch: refetchNotifications,
  } = useListNotificationsQuery(undefined, { pollingInterval: 30000 })
  const [markRead] = useMarkNotificationReadMutation()
  const [markAllRead] = useMarkAllNotificationsReadMutation()

  const workspace = workspaceId
    ? workspaces?.find((item) => item.id === workspaceId)
    : workspaces?.[0]
  const canManageWorkspace = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'
  const homePath = workspace?.id ? `/workspaces/${workspace.id}` : '/dashboard'

  useEffect(() => {
    if (!mobileNavOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileNavOpen])
  const fullName = [currentUser?.firstName, currentUser?.lastName]
    .filter((name): name is string => Boolean(name?.trim()))
    .join(' ')
  const initials = [currentUser?.firstName, currentUser?.lastName]
    .filter((name): name is string => Boolean(name?.trim()))
    .map((name) => name.trim()[0]?.toUpperCase())
    .join('')

  const handleLogout = async () => {
    if (IS_CLERK_AUTH) {
      dispatch(setUnauthenticated())
      dispatch(baseApi.util.resetApiState())
      try {
        await signOutClerk({ redirectUrl: '/login' })
      } catch {
        navigate('/login', { replace: true, state: 'logout-failed' })
      }
      return
    }
    try {
      await logout().unwrap()
    } catch {
      navigate('/login', { replace: true, state: 'logout-failed' })
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#172033]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-[#E7EDF5] bg-white px-5 py-6 md:flex md:flex-col">
        <Link to={homePath} className="flex items-center px-2">
          <img src="/logo_in_UI.webp" alt="DelivFlow" className="h-auto w-40 max-w-full object-contain object-left" />
        </Link>

        <label className="mt-8 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
            {workspace?.name?.charAt(0).toUpperCase() ?? 'W'}
          </span>
          <select
            aria-label="Select workspace"
            className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"
            disabled={!workspaces?.length}
            value={workspace?.id ?? ''}
            onChange={(event) => {
              const nextWorkspaceId = event.target.value
              if (nextWorkspaceId) navigate(`/workspaces/${nextWorkspaceId}`)
            }}
          >
            {!workspace && <option value="">No workspace</option>}
            {(workspaces ?? []).map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>

        <nav className="mt-7 space-y-1.5" aria-label="Workspace navigation">
          <NavItem to={homePath} icon={<LayoutDashboard size={18} />} label="Home" />
          {workspace && (
            <>
              <NavItem to={`/workspaces/${workspace.id}/overview`} icon={<LayoutDashboard size={18} />} label="Overview" />
              <NavItem to={`/workspaces/${workspace.id}/projects`} icon={<FolderKanban size={18} />} label="Projects" />
              {canManageWorkspace && (
                <NavItem to={`/workspaces/${workspace.id}/project-templates`} icon={<Copy size={18} />} label="Project templates" />
              )}
              <NavItem to={`/workspaces/${workspace.id}/members`} icon={<Users size={18} />} label="Workspace members" />
              {canManageWorkspace && (
                <NavItem to={`/workspaces/${workspace.id}/settings`} icon={<Settings size={18} />} label="Settings" />
              )}
            </>
          )}
          <NavItem to="/profile" icon={<UserRound size={18} />} label="My Profile" />
          <NavItem to="/notification-preferences" icon={<Bell size={18} />} label="Notifications" />
        </nav>

        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut}
          className="mt-auto flex min-h-10 items-center gap-3 rounded-lg border-t border-slate-100 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-slate-950/45 md:hidden"
          onClick={(event) => {
            if (event.target === event.currentTarget) setMobileNavOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="flex h-full w-72 max-w-[85vw] flex-col bg-white px-5 py-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <Link to={homePath} onClick={() => setMobileNavOpen(false)} className="flex items-center">
                <img src="/logo_in_UI.webp" alt="DelivFlow" className="h-auto w-36 max-w-full object-contain object-left" />
              </Link>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X size={20} />
              </button>
            </div>

            {workspacesLoading && (
              <p className="mt-6 text-xs text-slate-500">Loading workspaces...</p>
            )}
            {workspacesError && (
              <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                Workspaces could not be loaded.
                <button
                  type="button"
                  onClick={() => void refetchWorkspaces()}
                  className="ml-2 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}

            <nav className="mt-6 space-y-1.5" aria-label="Mobile workspace navigation">
              <NavItem to={homePath} icon={<LayoutDashboard size={18} />} label="Home" onNavigate={() => setMobileNavOpen(false)} />
              {workspace && (
                <>
                  <NavItem to={`/workspaces/${workspace.id}/overview`} icon={<LayoutDashboard size={18} />} label="Overview" onNavigate={() => setMobileNavOpen(false)} />
                  <NavItem to={`/workspaces/${workspace.id}/projects`} icon={<FolderKanban size={18} />} label="Projects" onNavigate={() => setMobileNavOpen(false)} />
                  {canManageWorkspace && (
                    <NavItem to={`/workspaces/${workspace.id}/project-templates`} icon={<Copy size={18} />} label="Project templates" onNavigate={() => setMobileNavOpen(false)} />
                  )}
                  <NavItem to={`/workspaces/${workspace.id}/members`} icon={<Users size={18} />} label="Workspace members" onNavigate={() => setMobileNavOpen(false)} />
                  {canManageWorkspace && (
                    <NavItem to={`/workspaces/${workspace.id}/settings`} icon={<Settings size={18} />} label="Settings" onNavigate={() => setMobileNavOpen(false)} />
                  )}
                </>
              )}
              <NavItem to="/profile" icon={<UserRound size={18} />} label="My Profile" onNavigate={() => setMobileNavOpen(false)} />
              <NavItem to="/notification-preferences" icon={<Bell size={18} />} label="Notifications" onNavigate={() => setMobileNavOpen(false)} />
            </nav>

            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false)
                void handleLogout()
              }}
              disabled={isLoggingOut}
              className="mt-auto flex min-h-10 items-center gap-3 rounded-lg border-t border-slate-100 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut size={18} />
              Sign out
            </button>
          </div>
        </div>
      )}

      <main className="md:pl-64">
        <header className="flex h-16 items-center justify-between border-b border-[#E7EDF5] bg-white px-5 md:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <Menu size={20} />
            </button>
            <ContextualTooltip
              id="workspace-nav"
              title="Workspace navigation"
              description="Switch workspaces and use the menu to access overview, projects, templates, and members."
              when={Boolean(workspaces?.length)}
              className="min-w-0 items-center"
            >
              <div className="flex min-w-0 items-center">
                {workspaces?.length ? (
                  <select
                    aria-label="Select workspace"
                    value={workspace?.id ?? ''}
                    onChange={(event) => {
                      const nextWorkspaceId = event.target.value
                      if (nextWorkspaceId) navigate(`/workspaces/${nextWorkspaceId}`)
                    }}
                    className="mr-3 max-w-36 truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500 md:hidden"
                  >
                    {(workspaces ?? []).map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                ) : null}
                <span className="hidden max-w-56 truncate text-sm font-semibold text-slate-800 md:block">
                  {workspace?.name ?? 'DelivFlow'}
                </span>
              </div>
            </ContextualTooltip>
          </div>
          <div className="flex items-center gap-2">
            <OnboardingChecklistTrigger activeWorkspaceId={workspace?.id} />
            <ContextualTooltip
              id="notifications"
              align="right"
              title="Stay updated"
              description="Check deliverable reviews and invoice alerts here, or customize alerts in Notifications."
              when={Boolean(workspaces?.length)}
            >
              <details className="relative">
              <summary aria-label="Notifications" className="relative list-none cursor-pointer rounded-full p-2 text-slate-600 hover:bg-slate-100">
                <Bell size={19} />
                {(notificationSummary?.unreadCount ?? 0) > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {notificationSummary?.unreadCount}
                  </span>
                )}
              </summary>
              <div className="absolute right-0 z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-900">Notifications</p>
                  <button type="button" onClick={() => void markAllRead()} className="text-xs font-medium text-blue-700 hover:underline">
                    Mark all read
                  </button>
                </div>
                <div className="max-h-96 overflow-y-auto p-2">
                  {notificationsLoading ? (
                    <p className="px-3 py-5 text-center text-sm text-slate-500">Loading notifications...</p>
                  ) : notificationsError ? (
                    <div className="px-3 py-5 text-center">
                      <p className="text-sm text-red-700">Notifications could not be loaded.</p>
                      <button type="button" onClick={() => void refetchNotifications()} className="mt-2 text-xs font-semibold text-blue-700 hover:underline">
                        Try again
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <p className="px-3 py-5 text-center text-sm text-slate-500">No notifications</p>
                  ) : notifications.map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => {
                        void markRead(notification.id)
                        if (notification.workspaceId && notification.projectId) {
                            if (notification.referenceType === 'DELIVERABLE' && notification.referenceId) {
                              navigate(`/workspaces/${notification.workspaceId}/projects/${notification.projectId}/deliverables/${notification.referenceId}`)
                            } else if (notification.referenceType === 'INVOICE' && notification.referenceId) {
                              navigate(`/workspaces/${notification.workspaceId}/projects/${notification.projectId}/invoices/${notification.referenceId}`)
                            } else {
                              navigate(`/workspaces/${notification.workspaceId}/projects/${notification.projectId}/overview`)
                            }
                        } else if (workspaceId && projectId) {
                          navigate(`/workspaces/${workspaceId}/projects/${projectId}/deliverables`)
                        } else {
                          navigate('/dashboard')
                        }
                      }}
                      className={`block w-full rounded-lg px-3 py-2.5 text-left ${notification.unread ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                    >
                      <p className="text-sm font-semibold text-slate-800">{notification.title}</p>
                      {notification.body && <p className="mt-1 text-xs text-slate-600">{notification.body}</p>}
                      <time className="mt-1 block text-[11px] text-slate-400">
                        {new Date(notification.createdAt).toLocaleString()}
                      </time>
                    </button>
                  ))}
                </div>
              </div>
              </details>
            </ContextualTooltip>
            <details className="relative">
              <summary
                aria-label="Open user profile menu"
                className="flex list-none cursor-pointer items-center gap-2 rounded-full p-1.5 text-left hover:bg-slate-100"
              >
                {currentUser?.avatarUrl ? (
                  <img src={currentUser.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                    {initials || '?'}
                  </span>
                )}
                <span className="hidden max-w-36 truncate text-sm font-medium text-slate-700 sm:block">
                  {fullName || currentUser?.username || 'My account'}
                </span>
              </summary>
              <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                <div className="flex items-center gap-3 border-b border-slate-100 px-2 pb-3">
                  {currentUser?.avatarUrl ? (
                    <img src={currentUser.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                      {initials || '?'}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{fullName || 'Your profile'}</p>
                    <p className="truncate text-xs text-slate-500">{currentUser?.email ?? ''}</p>
                    <p className="truncate text-xs text-slate-500">
                      {currentUser?.username ? `Username: ${currentUser.username}` : ''}
                    </p>
                  </div>
                </div>
                <Link
                  to="/profile"
                  className="mt-2 block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  My Profile
                </Link>
              </div>
            </details>
          </div>
        </header>
        {workspaceId && projectId && workspace && project && (
          <section className="border-b border-slate-200/80 bg-white px-5 pt-4 md:px-8">
            <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
              <Link to={`/workspaces/${workspaceId}`} className="max-w-[40%] truncate align-middle hover:text-blue-600">
                {workspace.name}
              </Link>
              <span className="px-2" aria-hidden="true">/</span>
              <span className="inline-block max-w-[55%] truncate align-middle text-slate-700">{project.name}</span>
            </nav>
            <h1 className="mt-1 max-w-full truncate text-xl font-semibold text-slate-900">{project.name}</h1>
            <nav aria-label="Project navigation" className="mt-3 flex gap-5 overflow-x-auto">
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}/overview`} label="Overview" />
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}/deliverables`} label="Deliverables" />
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}/invoices`} label="Invoices" />
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}/activity`} label="Activity" />
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}/members`} label="Members" />
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}`} label="Details" />
            </nav>
          </section>
        )}
        <OnboardingExperience activeWorkspaceId={workspace?.id} />
        <Outlet />
      </main>
    </div>
  )
}

function NavItem({
  to,
  icon,
  label,
  end = true,
  onNavigate,
}: {
  to: string
  icon: React.ReactNode
  label: string
  end?: boolean
  onNavigate?: () => void
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
          isActive ? 'bg-[#EFF6FF] text-[#2563EB]' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`
      }
    >
      {icon}
      {label}
    </NavLink>
  )
}

function ProjectTab({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        `shrink-0 border-b-2 px-1 pb-3 text-sm font-medium ${
          isActive
            ? 'border-blue-600 text-blue-600'
            : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
        }`
      }
    >
      {label}
    </NavLink>
  )
}

export default DashboardShell
