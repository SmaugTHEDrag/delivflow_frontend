import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FolderKanban, Plus, Search } from 'lucide-react'
import { useGetWorkspaceQuery, useListProjectsQuery } from './workspaceApi'
import CreateProjectDialog from './CreateProjectDialog'
import type { Project } from './workspaceTypes'

type StatusFilter = 'ALL' | Project['status']
type ProjectSort = 'RECENT' | 'NAME'

function WorkspaceProjectsPage() {
  const { workspaceId = '' } = useParams()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [sort, setSort] = useState<ProjectSort>('RECENT')
  const [createOpen, setCreateOpen] = useState(false)
  const { currentData: workspace, isLoading: workspaceLoading, isError: workspaceError } =
    useGetWorkspaceQuery(workspaceId)
  const { currentData: projects = [], isLoading: projectsLoading, isError: projectsError } =
    useListProjectsQuery(workspaceId)

  const visibleProjects = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    return projects
      .filter((project) => status === 'ALL' || project.status === status)
      .filter((project) => !term
        || project.name.toLocaleLowerCase().includes(term)
        || (project.description ?? '').toLocaleLowerCase().includes(term))
      .sort((a, b) => sort === 'NAME'
        ? a.name.localeCompare(b.name)
        : b.updatedAt.localeCompare(a.updatedAt))
  }, [projects, search, sort, status])

  if (workspaceLoading) {
    return <main className="mx-auto max-w-[1180px] px-5 py-8 text-sm text-slate-500 md:px-8">Loading workspace...</main>
  }
  if (workspaceError || !workspace) {
    return (
      <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          Projects could not be loaded. Check that you have access to this workspace.
        </div>
      </main>
    )
  }

  const canCreateProject = workspace.currentUserRole === 'OWNER'

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-7 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-blue-600">{workspace.name}</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">Find and manage projects in this workspace.</p>
        </div>
        {canCreateProject && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={17} />
            Create project
          </button>
        )}
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px]">
          <label className="relative block">
            <span className="sr-only">Search projects</span>
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects"
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <label className="text-sm text-slate-600">
            <span className="sr-only">Filter by status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as StatusFilter)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-blue-500"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On hold</option>
              <option value="COMPLETED">Completed</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
          <label className="text-sm text-slate-600">
            <span className="sr-only">Sort projects</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as ProjectSort)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-blue-500"
            >
              <option value="RECENT">Recently updated</option>
              <option value="NAME">Name: A to Z</option>
            </select>
          </label>
        </div>
      </section>

      <section className="mt-5">
        {projectsLoading && <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">Loading projects...</div>}
        {projectsError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Projects could not be loaded.</div>}
        {!projectsLoading && !projectsError && visibleProjects.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <FolderKanban size={26} className="mx-auto text-slate-400" />
            <p className="mt-2 font-semibold text-slate-800">
              {projects.length === 0 ? 'No projects yet' : 'No matching projects'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {projects.length === 0
                ? 'Projects created in this workspace will appear here.'
                : 'Try a different search or status filter.'}
            </p>
          </div>
        )}
        {!projectsLoading && !projectsError && visibleProjects.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleProjects.map((project) => (
              <Link
                key={project.id}
                to={`/workspaces/${workspaceId}/projects/${project.id}`}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <FolderKanban size={20} />
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    {project.status.replaceAll('_', ' ')}
                  </span>
                </div>
                <h2 className="mt-4 font-semibold text-slate-900">{project.name}</h2>
                <p className="mt-1 min-h-10 text-sm text-slate-500">
                  {project.description || 'No project description'}
                </p>
                <p className="mt-4 text-xs text-slate-400">
                  Updated {new Date(project.updatedAt).toLocaleDateString()}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {createOpen && (
        <CreateProjectDialog
          workspaceId={workspaceId}
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={(project: Project) => {
            setCreateOpen(false)
            navigate(`/workspaces/${workspaceId}/projects/${project.id}`)
          }}
        />
      )}
    </main>
  )
}

export default WorkspaceProjectsPage
