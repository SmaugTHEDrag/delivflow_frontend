import { Link, useNavigate, useParams } from 'react-router-dom'
import { useState } from 'react'
import { CalendarDays, FolderKanban, Plus, Users } from 'lucide-react'
import CreateWorkspaceDialog from './CreateWorkspaceDialog'
import {
  useGetWorkspaceStatisticsQuery,
  useListProjectsQuery,
  useListWorkspacesQuery,
} from './workspaceApi'
import { useGetWorkspaceDeliverableInsightsQuery, useListWorkspaceActivityQuery } from './deliverableApi'
import { useGetWorkspaceFinancialInsightsQuery } from './invoiceApi'
import { formatCurrencyAmount } from '@/utils/currency'
import type { Project, Workspace } from './workspaceTypes'

function DashboardPage() {
  const navigate = useNavigate()
  const { workspaceId } = useParams()
  const [createOpen, setCreateOpen] = useState(false)
  const {
    currentData: workspaces = [],
    isLoading,
    isError,
    refetch: refetchWorkspaces,
  } = useListWorkspacesQuery()
  const selectedWorkspace = workspaceId
    ? workspaces.find((workspace) => workspace.id === workspaceId)
    : workspaces[0]
  const {
    currentData: projects = [],
    isLoading: projectsLoading,
    isError: projectsError,
    refetch: refetchProjects,
  } = useListProjectsQuery(selectedWorkspace?.id ?? '', { skip: !selectedWorkspace })
  const { data: statistics } = useGetWorkspaceStatisticsQuery(
    selectedWorkspace?.id ?? '',
    { skip: !selectedWorkspace },
  )
  const { data: deliverableInsights } = useGetWorkspaceDeliverableInsightsQuery(
    selectedWorkspace?.id ?? '',
    { skip: !selectedWorkspace },
  )
  const { data: workspaceActivity = [] } = useListWorkspaceActivityQuery(
    selectedWorkspace?.id ?? '',
    { skip: !selectedWorkspace },
  )
  const { data: financialInsights } = useGetWorkspaceFinancialInsightsQuery(
    selectedWorkspace?.id ?? '',
    {
      skip: !selectedWorkspace
        || (selectedWorkspace?.currentUserRole !== 'OWNER'
          && selectedWorkspace?.currentUserRole !== 'ADMIN'),
    },
  )

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[#2563EB]">Workspace home</p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-[#172033]">Welcome back</h1>
        </div>
        {!isLoading && !isError && selectedWorkspace && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E7EDF5] bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <Plus size={16} /> Create workspace
            </button>
            <Link
              to={`/workspaces/${selectedWorkspace.id}`}
              className="inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              Open workspace
            </Link>
          </div>
        )}
      </div>

      {isLoading && <DashboardSkeleton />}
      {isError && (
        <section className="mt-6 flex flex-col gap-4 rounded-xl border border-red-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <h2 className="font-semibold text-[#172033]">Workspaces could not be loaded</h2>
            <p className="mt-1 text-sm text-slate-500">Check your connection and try again.</p>
          </div>
          <button
            type="button"
            onClick={() => void refetchWorkspaces()}
            className="h-10 shrink-0 rounded-lg border border-[#E7EDF5] px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            Try again
          </button>
        </section>
      )}
      {!isLoading && !isError && !workspaceId && workspaces.length === 0 && (
        <section className="mt-6 rounded-xl border border-[#E7EDF5] bg-white p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
            <Plus size={24} />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[#172033]">Create your first workspace</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            A workspace keeps projects, deliverables, and team members together.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <Plus size={17} /> Create workspace
          </button>
        </section>
      )}
      {!isLoading && !isError && workspaceId && !selectedWorkspace && (
        <section className="mt-6 flex flex-col gap-4 rounded-xl border border-amber-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <h2 className="font-semibold text-[#172033]">Workspace unavailable</h2>
            <p className="mt-1 text-sm text-slate-500">
              This workspace is unavailable or you no longer have access to it. Choose another workspace to continue.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetchWorkspaces()}
            className="h-10 shrink-0 rounded-lg border border-[#E7EDF5] px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            Try again
          </button>
        </section>
      )}
      {!isLoading && !isError && selectedWorkspace && (
        <>
          <section className="mt-6 rounded-xl border border-[#E7EDF5] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-lg font-bold text-[#2563EB]">
                  {selectedWorkspace.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Selected workspace</p>
                  <h2 className="mt-1 truncate text-lg font-semibold text-[#172033]">{selectedWorkspace.name}</h2>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/workspaces/${selectedWorkspace.id}/members`}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E7EDF5] px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                >
                  <Users size={16} /> Members
                </Link>
                <Link
                  to={`/workspaces/${selectedWorkspace.id}/settings`}
                  className="inline-flex h-10 items-center rounded-lg border border-[#E7EDF5] px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                >
                  Settings
                </Link>
              </div>
            </div>
          </section>

          <section className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-xl border border-[#E7EDF5] bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Projects</p>
              <p className="mt-2 text-2xl font-bold text-[#172033]">{statistics?.totalProjects ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">{statistics?.activeProjects ?? 0} active · {statistics?.completedProjects ?? 0} completed</p>
            </article>
            <article className="rounded-xl border border-[#E7EDF5] bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Deliverables</p>
              <p className="mt-2 text-2xl font-bold text-[#172033]">{deliverableInsights?.totalDeliverables ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">{deliverableInsights?.inReviewDeliverables ?? 0} in review · {deliverableInsights?.approvedDeliverables ?? 0} approved</p>
            </article>
            {(selectedWorkspace.currentUserRole === 'OWNER'
              || selectedWorkspace.currentUserRole === 'ADMIN') && (
              <article className="rounded-xl border border-[#E7EDF5] bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Outstanding</p>
                <p className="mt-2 text-xl font-bold text-[#172033]">
                  {financialInsights
                    ? formatCurrencyAmount(financialInsights.outstandingBalance, 'VND')
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-slate-500">{financialInsights?.overdueInvoiceCount ?? 0} overdue</p>
              </article>
            )}
            <article className="rounded-xl border border-[#E7EDF5] bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recent activity</p>
              <p className="mt-2 text-2xl font-bold text-[#172033]">{workspaceActivity.length}</p>
              <p className="mt-1 text-xs text-slate-500">Latest workspace updates</p>
            </article>
          </section>

          {workspaces.length > 1 && (
            <section className="mt-7">
              <h2 className="text-sm font-semibold text-[#172033]">Your workspaces</h2>
              <p className="mt-1 text-sm text-slate-500">Switch to another workspace to see its projects.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {workspaces.map((workspace) => (
                  <WorkspaceChoice
                    key={workspace.id}
                    workspace={workspace}
                    selected={workspace.id === selectedWorkspace.id}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="mt-8">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#172033]">Projects</h2>
                <p className="mt-1 text-sm text-slate-500">Projects available in {selectedWorkspace.name}</p>
              </div>
              <Link
                to={`/workspaces/${selectedWorkspace.id}/projects`}
                className="shrink-0 text-sm font-semibold text-[#2563EB] transition-colors hover:text-[#1D4ED8]"
              >
                View all
              </Link>
            </div>
            {projectsLoading && <ProjectSkeleton />}
            {projectsError && (
              <div className="flex flex-col gap-4 rounded-xl border border-red-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
                <div>
                  <h3 className="font-semibold text-[#172033]">Projects could not be loaded</h3>
                  <p className="mt-1 text-sm text-slate-500">Check your connection and try again.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void refetchProjects()}
                  className="h-10 shrink-0 rounded-lg border border-[#E7EDF5] px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                >
                  Try again
                </button>
              </div>
            )}
            {!projectsLoading && !projectsError && projects.length === 0 && (
              <div className="rounded-xl border border-dashed border-[#D5DFEC] bg-white px-6 py-10 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                  <FolderKanban size={22} />
                </span>
                <h3 className="mt-3 font-semibold text-[#172033]">No projects yet</h3>
                <p className="mt-1 text-sm text-slate-500">Projects for this workspace will appear here.</p>
                <Link
                  to={`/workspaces/${selectedWorkspace.id}/projects`}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#2563EB] transition-colors hover:bg-[#EFF6FF]"
                >
                  <Plus size={15} /> Go to projects
                </Link>
              </div>
            )}
            {!projectsLoading && !projectsError && projects.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {projects.slice(0, 3).map((project) => (
                  <Link
                    key={project.id}
                    to={`/workspaces/${selectedWorkspace.id}/projects/${project.id}`}
                    className="group rounded-xl border border-[#E7EDF5] bg-white p-5 transition-colors hover:border-blue-200 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] sm:p-6"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                        <FolderKanban size={18} />
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${projectStatusClass(project.status)}`}>
                        {project.status.replaceAll('_', ' ')}
                      </span>
                    </div>
                    <h3 className="mt-4 font-semibold text-[#172033] group-hover:text-[#2563EB]">{project.name}</h3>
                    <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500">
                      {project.description || 'No project description'}
                    </p>
                    <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
                      <CalendarDays size={13} />
                      Updated {new Date(project.updatedAt).toLocaleDateString()}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {createOpen && (
        <CreateWorkspaceDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={(workspace: Workspace) => {
            setCreateOpen(false)
            navigate(`/workspaces/${workspace.id}`, { replace: true })
          }}
        />
      )}
    </main>
  )
}

function DashboardSkeleton() {
  return (
    <div className="mt-6 space-y-8" role="status" aria-label="Loading workspace dashboard">
      <span className="sr-only">Loading workspace dashboard</span>
      <section className="rounded-xl border border-[#E7EDF5] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 animate-pulse rounded-xl bg-slate-100" />
          <div className="space-y-2">
            <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
            <div className="h-5 w-44 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      </section>
      <section>
        <div className="mb-4 space-y-2">
          <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-56 animate-pulse rounded bg-slate-100" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-40 animate-pulse rounded-xl border border-[#E7EDF5] bg-white p-5">
              <div className="h-9 w-9 rounded-lg bg-slate-100" />
              <div className="mt-4 h-4 w-3/5 rounded bg-slate-100" />
              <div className="mt-3 h-3 w-full rounded bg-slate-100" />
              <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function ProjectSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading projects">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="h-40 animate-pulse rounded-xl border border-[#E7EDF5] bg-white p-5 sm:p-6">
          <div className="h-9 w-9 rounded-lg bg-slate-100" />
          <div className="mt-4 h-4 w-3/5 rounded bg-slate-100" />
          <div className="mt-3 h-3 w-full rounded bg-slate-100" />
          <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  )
}

function projectStatusClass(status: Project['status']) {
  if (status === 'COMPLETED') return 'bg-emerald-50 text-emerald-700'
  if (status === 'ON_HOLD') return 'bg-amber-50 text-amber-700'
  if (status === 'ARCHIVED') return 'bg-slate-100 text-slate-600'
  return 'bg-[#EFF6FF] text-[#2563EB]'
}

function WorkspaceChoice({
  workspace,
  selected,
}: {
  workspace: Workspace
  selected: boolean
}) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => navigate(`/workspaces/${workspace.id}`)}
      className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
        selected
          ? 'border-blue-200 bg-[#EFF6FF] text-[#2563EB]'
          : 'border-[#E7EDF5] bg-white text-slate-700 hover:border-blue-200 hover:bg-slate-50 hover:text-[#2563EB]'
      }`}
    >
      {workspace.name}
    </button>
  )
}

export default DashboardPage
