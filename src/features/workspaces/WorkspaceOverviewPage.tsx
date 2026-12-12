import { Link, useParams } from 'react-router-dom'
import { FolderKanban, Users } from 'lucide-react'
import {
  useGetWorkspaceQuery,
  useListProjectsQuery,
  useListWorkspaceMembersQuery,
} from './workspaceApi'

function WorkspaceOverviewPage() {
  const { workspaceId = '' } = useParams()
  const { currentData: workspace, isLoading: workspaceLoading, isError: workspaceError } =
    useGetWorkspaceQuery(workspaceId)
  const { currentData: projects, isLoading: projectsLoading, isError: projectsError } =
    useListProjectsQuery(workspaceId)
  const { currentData: members, isLoading: membersLoading, isError: membersError } =
    useListWorkspaceMembersQuery(workspaceId)

  if (workspaceLoading) {
    return <main className="mx-auto max-w-[1180px] px-5 py-8 text-sm text-slate-500 md:px-8">Loading workspace...</main>
  }
  if (workspaceError || !workspace) {
    return (
      <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          Workspace overview could not be loaded. Check that you have access to this workspace.
        </div>
      </main>
    )
  }

  const recentProjects = [...(projects ?? [])]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4)

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-7 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
        <p className="text-sm font-medium text-blue-600">Workspace overview</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{workspace.name}</h1>
        <p className="mt-1 text-sm text-slate-500">A summary of activity and people in this workspace.</p>
        </div>
        <div className="flex gap-2">
          <Link to={`/workspaces/${workspaceId}/projects`} className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-700">View projects</Link>
          <Link to={`/workspaces/${workspaceId}/members`} className="rounded-lg bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Manage members</Link>
        </div>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <SummaryCard
          icon={<FolderKanban size={19} />}
          label="Projects"
          value={projectsLoading ? '…' : projectsError ? '—' : String(projects?.length ?? 0)}
          detail={projectsError ? 'Project count unavailable' : 'Projects in this workspace'}
        />
        <SummaryCard
          icon={<Users size={19} />}
          label="Members"
          value={membersLoading ? '…' : membersError ? '—' : String(members?.length ?? 0)}
          detail={membersError ? 'Member count unavailable' : 'People with workspace access'}
        />
      </section>

      <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="p-5 pb-0">
            <h2 className="font-semibold text-slate-900">Recent projects</h2>
            <p className="mt-1 text-sm text-slate-500">Recently updated work in this workspace.</p>
          </div>
          <Link
            to={`/workspaces/${workspaceId}/projects`}
            className="mr-5 mt-5 shrink-0 text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            View all
          </Link>
        </div>
        {projectsLoading && <p className="py-5 text-sm text-slate-500">Loading projects...</p>}
        {projectsError && <p role="alert" className="py-5 text-sm text-red-700">Projects could not be loaded.</p>}
        {!projectsLoading && !projectsError && recentProjects.length === 0 && (
          <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">No projects in this workspace yet.</p>
        )}
        {!projectsLoading && !projectsError && recentProjects.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {recentProjects.map((project) => (
              <li key={project.id}>
                <Link to={`/workspaces/${workspaceId}/projects/${project.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{project.name}</p>
                    {project.description && <p className="mt-1 truncate text-sm text-slate-500">{project.description}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${projectStatusClass(project.status)}`}>{project.status.replaceAll('_', ' ')}</span>
                    <span className="hidden text-xs text-slate-500 sm:block">Updated {new Date(project.updatedAt).toLocaleDateString()}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: React.ReactNode
  label: string
  value: string
  detail: string
}) {
  return (
    <article className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">{icon}</span>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        <p className="text-xs text-slate-500">{detail}</p>
      </div>
    </article>
  )
}

function projectStatusClass(status: string) {
  if (status === 'COMPLETED') return 'bg-emerald-50 text-emerald-700'
  if (status === 'ON_HOLD') return 'bg-amber-50 text-amber-700'
  if (status === 'ARCHIVED') return 'bg-slate-100 text-slate-600'
  return 'bg-blue-50 text-blue-700'
}

export default WorkspaceOverviewPage
