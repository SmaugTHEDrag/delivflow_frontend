import { Link, useParams } from 'react-router-dom'
import { FolderKanban, Users } from 'lucide-react'
import {
  useGetWorkspaceQuery,
  useListProjectsQuery,
  useListWorkspaceMembersQuery,
} from './workspaceApi'
import { PageFrame, PageHeader, Surface, StatusBadge } from '@/components/AuthenticatedPage'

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
    <PageFrame>
      <PageHeader
        eyebrow="Workspace"
        title={workspace.name}
        description="A summary of activity and people in this workspace."
        actions={
          <>
            <Link to={`/workspaces/${workspaceId}/projects`} className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-slate-950">Projects</Link>
            <Link to={`/workspaces/${workspaceId}/members`} className="rounded-lg bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">Members</Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Surface>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-950">Recent projects</h2>
              <p className="mt-1 text-xs text-slate-500">Ordered by the latest update.</p>
            </div>
            <Link to={`/workspaces/${workspaceId}/projects`} className="text-xs font-bold text-blue-700 hover:text-blue-800">View all</Link>
          </div>
        {projectsLoading && <p className="py-5 text-sm text-slate-500">Loading projects...</p>}
        {projectsError && <p role="alert" className="py-5 text-sm text-red-700">Projects could not be loaded.</p>}
        {!projectsLoading && !projectsError && recentProjects.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-slate-500">No projects in this workspace yet.</p>
        )}
        {!projectsLoading && !projectsError && recentProjects.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {recentProjects.map((project) => (
              <li key={project.id}>
                <Link to={`/workspaces/${workspaceId}/projects/${project.id}`} className="grid gap-3 px-5 py-4 hover:bg-slate-50 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{project.name}</p>
                    {project.description && <p className="mt-1 truncate text-xs text-slate-500">{project.description}</p>}
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <StatusBadge tone={project.status === 'COMPLETED' ? 'emerald' : project.status === 'ON_HOLD' ? 'amber' : project.status === 'ARCHIVED' ? 'slate' : 'blue'}>
                      {project.status.replaceAll('_', ' ')}
                    </StatusBadge>
                    <time className="text-xs text-slate-400">{new Date(project.updatedAt).toLocaleDateString()}</time>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        </Surface>

        <aside className="space-y-3">
          <SummaryCard icon={<FolderKanban size={18} />} label="Projects" value={projectsLoading ? '…' : projectsError ? '—' : String(projects?.length ?? 0)} detail={projectsError ? 'Unavailable' : 'In this workspace'} />
          <SummaryCard icon={<Users size={18} />} label="Members" value={membersLoading ? '…' : membersError ? '—' : String(members?.length ?? 0)} detail={membersError ? 'Unavailable' : 'With workspace access'} />
        </aside>
      </div>
    </PageFrame>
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

export default WorkspaceOverviewPage
