import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { Bell, FolderKanban, LayoutDashboard, LogOut, Settings, Users } from 'lucide-react'
import { useListWorkspacesQuery } from '@/features/workspaces/workspaceApi'
import { useLogoutMutation } from '@/features/auth/authApi'

function DashboardShell() {
  const { workspaceId, projectId } = useParams()
  const navigate = useNavigate()
  const { data: workspaces } = useListWorkspacesQuery()
  const [logout] = useLogoutMutation()

  const workspace = workspaces?.find((item) => item.id === workspaceId) ?? workspaces?.[0]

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

        <nav className="mt-7 space-y-1">
          <NavItem to="/dashboard" icon={<LayoutDashboard size={18} />} label="Home" />
          {workspace && (
            <>
              <NavItem to={`/workspaces/${workspace.id}`} icon={<LayoutDashboard size={18} />} label="Overview" />
              <NavItem to={`/workspaces/${workspace.id}/projects`} icon={<FolderKanban size={18} />} label="Projects" />
              <NavItem to={`/workspaces/${workspace.id}/members`} icon={<Users size={18} />} label="Workspace members" />
              <NavItem to={`/workspaces/${workspace.id}/settings`} icon={<Settings size={18} />} label="Settings" />
              {projectId && (
                <>
                  <NavItem to={`/workspaces/${workspace.id}/projects/${projectId}/members`} icon={<Users size={18} />} label="Project members" />
                  <NavItem to={`/workspaces/${workspace.id}/projects/${projectId}`} icon={<Settings size={18} />} label="Project details" />
                </>
              )}
            </>
          )}
        </nav>

        <button
          type="button"
          onClick={() => void logout()}
          className="mt-auto flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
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
          <button className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications">
            <Bell size={19} />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-white bg-red-500" />
          </button>
        </header>
        <Outlet />
      </main>
    </div>
  )
}

function NavItem({
  to,
  icon,
  label,
}: {
  to: string
  icon: React.ReactNode
  label: string
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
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

export default DashboardShell
