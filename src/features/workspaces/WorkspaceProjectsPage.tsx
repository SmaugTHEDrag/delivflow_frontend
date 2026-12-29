import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FolderKanban, Plus, Search } from 'lucide-react'
import { useGetWorkspaceQuery, useListProjectsQuery } from './workspaceApi'
import CreateProjectDialog from './CreateProjectDialog'
import type { Project } from './workspaceTypes'
import { PageFrame, PageHeader, Surface, StatusBadge, EmptyState } from '@/components/AuthenticatedPage'
import ContextualTooltip from '@/features/onboarding/ContextualTooltip'

type StatusFilter = 'ALL' | Project['status']
type ProjectSort = 'RECENT' | 'NAME'

function WorkspaceProjectsPage() {
  const { workspaceId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [sort, setSort] = useState<ProjectSort>('RECENT')
  const initialTemplateId = searchParams.get('templateId') ?? undefined
  const [createOpen, setCreateOpen] = useState(Boolean(initialTemplateId))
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
    <PageFrame>
      <PageHeader
        eyebrow={workspace.name}
        title="Projects"
        description="Find and manage projects in this workspace."
        actions={canCreateProject ? (
          <ContextualTooltip
            id="project-creation"
            align="right"
            title="Create a project"
            description="Start from scratch or pick a workspace template to organize deliverables and billing."
            when={!projectsLoading && !projectsError && projects.length === 0 && !createOpen}
          >
            <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800">
              <Plus size={17} /> New project
            </button>
          </ContextualTooltip>
        ) : undefined}
      />

      <Surface className="p-4">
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
      </Surface>

      <section className="mt-5" aria-label="Project list">
        {projectsLoading && <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">Loading projects...</div>}
        {projectsError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Projects could not be loaded.</div>}
        {!projectsLoading && !projectsError && visibleProjects.length === 0 && (
          <EmptyState
            title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
            description={projects.length === 0 ? 'Projects created in this workspace will appear here.' : 'Try a different search or status filter.'}
          />
        )}
        {!projectsLoading && !projectsError && visibleProjects.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleProjects.map((project) => (
              <Link
                key={project.id}
                to={`/workspaces/${workspaceId}/projects/${project.id}`}
                className="group flex min-h-44 flex-col rounded-xl border border-slate-200/90 bg-white p-5 transition hover:border-slate-300 hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-500 group-hover:border-blue-200 group-hover:bg-blue-50 group-hover:text-blue-700">
                    <FolderKanban size={18} />
                  </span>
                  <StatusBadge tone={project.status === 'COMPLETED' ? 'emerald' : project.status === 'ON_HOLD' ? 'amber' : project.status === 'ARCHIVED' ? 'slate' : 'blue'}>
                    {project.status.replaceAll('_', ' ')}
                  </StatusBadge>
                </div>
                <h2 className="mt-5 font-bold text-slate-950 group-hover:text-blue-700">{project.name}</h2>
                <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-500">
                  {project.description || 'No project description'}
                </p>
                <p className="mt-auto pt-5 text-xs text-slate-400">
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
          onClose={() => {
            setCreateOpen(false)
            if (initialTemplateId) {
              const next = new URLSearchParams(searchParams)
              next.delete('templateId')
              setSearchParams(next, { replace: true })
            }
          }}
          onCreated={(project: Project) => {
            setCreateOpen(false)
            if (initialTemplateId) {
              const next = new URLSearchParams(searchParams)
              next.delete('templateId')
              setSearchParams(next, { replace: true })
            }
            navigate(`/workspaces/${workspaceId}/projects/${project.id}`)
          }}
          initialTemplateId={initialTemplateId}
        />
      )}
    </PageFrame>
  )
}

export default WorkspaceProjectsPage
