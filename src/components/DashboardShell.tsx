import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { Bell, FolderKanban, LayoutDashboard, LogOut, Settings, UserRound, Users } from 'lucide-react'
import { useGetProjectQuery, useListWorkspacesQuery } from '@/features/workspaces/workspaceApi'
import { useGetCurrentUserQuery, useLogoutMutation } from '@/features/auth/authApi'

function DashboardShell() {
  const { workspaceId, projectId } = useParams()
  const navigate = useNavigate()
  const { currentData: workspaces } = useListWorkspacesQuery()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: project } = useGetProjectQuery(
    { workspaceId: workspaceId ?? '', projectId: projectId ?? '' },
    { skip: !workspaceId || !projectId },
  )
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation()

  const workspace = workspaceId
    ? workspaces?.find((item) => item.id === workspaceId)
    : workspaces?.[0]
  const homePath = workspace?.id ? `/workspaces/${workspace.id}` : '/dashboard'
  const fullName = [currentUser?.firstName, currentUser?.lastName]
    .filter((name): name is string => Boolean(name?.trim()))
    .join(' ')
  const initials = [currentUser?.firstName, currentUser?.lastName]
    .filter((name): name is string => Boolean(name?.trim()))
    .map((name) => name.trim()[0]?.toUpperCase())
    .join('')

  const handleLogout = async () => {
    try {
      await logout().unwrap()
    } catch {
      navigate('/login', { replace: true, state: 'logout-failed' })
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-slate-200/80 bg-white px-5 py-6 md:flex md:flex-col">
        <Link to="/dashboard" className="flex items-center gap-2 px-2 text-xl font-bold text-slate-900">
          <span className="flex h-9 w-9 items-center rounded-lg bg-blue-600 text-white">
            <span className="mx-auto text-sm">D</span>
          </span>
          DelivFlow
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

        <nav className="mt-7 space-y-1.5">
          <NavItem to={homePath} icon={<LayoutDashboard size={18} />} label="Home" />
          {workspace && (
            <>
              <NavItem to={`/workspaces/${workspace.id}/overview`} icon={<LayoutDashboard size={18} />} label="Overview" />
              <NavItem to={`/workspaces/${workspace.id}/projects`} icon={<FolderKanban size={18} />} label="Projects" />
              <NavItem to={`/workspaces/${workspace.id}/members`} icon={<Users size={18} />} label="Workspace members" />
              <NavItem to={`/workspaces/${workspace.id}/settings`} icon={<Settings size={18} />} label="Settings" />
            </>
          )}
          <NavItem to="/profile" icon={<UserRound size={18} />} label="My Profile" />
        </nav>

        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut}
          className="mt-auto flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>

      <main className="md:pl-64">
        <header className="flex h-16 items-center justify-between border-b border-slate-200/80 bg-white px-5 md:px-8">
          <div>
            <span className="text-sm font-semibold text-slate-800">
              {workspace?.name ?? 'DelivFlow'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications">
              <Bell size={19} />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-white bg-red-500" />
            </button>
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
              <Link to={`/workspaces/${workspaceId}`} className="hover:text-blue-600">
                {workspace.name}
              </Link>
              <span className="px-2" aria-hidden="true">/</span>
              <span className="text-slate-700">{project.name}</span>
            </nav>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">{project.name}</h1>
            <nav aria-label="Project navigation" className="mt-3 flex gap-5 overflow-x-auto">
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}/overview`} label="Overview" />
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}/members`} label="Members" />
              <ProjectTab to={`/workspaces/${workspaceId}/projects/${projectId}`} label="Details" />
            </nav>
          </section>
        )}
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
}: {
  to: string
  icon: React.ReactNode
  label: string
  end?: boolean
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
          isActive ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-100'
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
