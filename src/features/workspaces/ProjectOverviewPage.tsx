import { Link, useParams } from 'react-router-dom'
import { Activity, CalendarDays, FolderKanban, Users } from 'lucide-react'
import { useGetProjectQuery, useListProjectMembersQuery } from './workspaceApi'
import { useListDeliverablesQuery, useListProjectActivityQuery } from './deliverableApi'
import { PageFrame, PageHeader, StatusBadge } from '@/components/AuthenticatedPage'
import ContextualTooltip from '@/features/onboarding/ContextualTooltip'

function ProjectOverviewPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const { currentData: project, isLoading, isError } =
    useGetProjectQuery({ workspaceId, projectId })
  const { data: members = [], isLoading: membersLoading } =
    useListProjectMembersQuery({ workspaceId, projectId })
  const { data: deliverables = [], isLoading: deliverablesLoading } =
    useListDeliverablesQuery({ workspaceId, projectId })
  const { data: activities = [], isLoading: activitiesLoading } =
    useListProjectActivityQuery({ workspaceId, projectId })

  if (isLoading) {
    return <main className="mx-auto max-w-[1180px] px-5 py-6 text-sm text-slate-500 md:px-8">Loading project...</main>
  }
  if (isError || !project) {
    return <main className="mx-auto max-w-[1180px] px-5 py-6 text-sm text-red-700 md:px-8">Project could not be loaded or is not accessible in this workspace.</main>
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Project overview"
        title={project.name}
        description={project.description || 'No project description'}
        actions={
          <StatusBadge tone={project.status === 'COMPLETED' ? 'emerald' : project.status === 'ON_HOLD' ? 'amber' : project.status === 'ARCHIVED' ? 'slate' : 'blue'}>
            {project.status.replaceAll('_', ' ')}
          </StatusBadge>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <SummaryCard icon={<Users size={18} />} label="Project members" value={membersLoading ? '…' : String(members.length)} to={`/workspaces/${workspaceId}/projects/${projectId}/members`} />
        <SummaryCard icon={<FolderKanban size={18} />} label="Deliverables" value={deliverablesLoading ? '…' : String(deliverables.length)} to={`/workspaces/${workspaceId}/projects/${projectId}/deliverables`} />
        <SummaryCard icon={<Activity size={18} />} label="Activity records" value={activitiesLoading ? '…' : String(activities.length)} to={`/workspaces/${workspaceId}/projects/${projectId}/activity`} />
      </section>

      <ContextualTooltip
        id="project-overview"
        title="Track project progress"
        description="Progress updates automatically as submitted deliverables are reviewed and approved."
        className="mt-5"
      />

      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Project progress</p>
            <p className="mt-1 text-sm text-slate-500">
              {(project.totalSubmittedDeliverables ?? 0) === 0
                ? 'No submitted deliverables yet'
                : `${project.approvedDeliverables ?? 0} of ${project.totalSubmittedDeliverables} submitted deliverables approved`}
            </p>
          </div>
          <p className="text-2xl font-bold text-slate-900">{project.progressPercentage ?? 0}%</p>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-[width]"
            style={{ width: `${project.progressPercentage ?? 0}%` }}
          />
        </div>
        {(project.totalSubmittedDeliverables ?? 0) > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-blue-50 px-3 py-2 text-blue-700">
              In review <b className="ml-1">{project.inReviewDeliverables ?? 0}</b>
            </div>
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-amber-700">
              Changes <b className="ml-1">{project.changesRequestedDeliverables ?? 0}</b>
            </div>
            <div className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-700">
              Approved <b className="ml-1">{project.approvedDeliverables ?? 0}</b>
            </div>
          </div>
        )}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-900">Recent deliverables</h2>
              <p className="mt-1 text-sm text-slate-500">Latest submissions and decisions.</p>
            </div>
            <Link to={`/workspaces/${workspaceId}/projects/${projectId}/deliverables`} className="text-sm font-semibold text-blue-600 hover:text-blue-700">View all</Link>
          </div>
          {deliverablesLoading ? (
            <p className="px-5 py-8 text-sm text-slate-500">Loading deliverables...</p>
          ) : deliverables.length === 0 ? (
            <p className="px-5 py-8 text-sm text-slate-500">No deliverables have been created.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {[...deliverables].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4).map((deliverable) => (
                <li key={deliverable.id}>
                  <Link to={`/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverable.id}`} className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{deliverable.title}</p>
                      <p className="mt-1 text-xs text-slate-500">Updated {new Date(deliverable.updatedAt).toLocaleDateString()}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{deliverable.status.replaceAll('_', ' ')}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Project information</h2>
            <dl className="mt-4 space-y-4">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Status</dt>
                <dd className="mt-1 text-sm font-medium text-slate-700">{project.status.replaceAll('_', ' ')}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Created</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-sm text-slate-700"><CalendarDays size={15} />{new Date(project.createdAt).toLocaleDateString()}</dd>
              </div>
            </dl>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Recent activity</h2>
              <Link to={`/workspaces/${workspaceId}/projects/${projectId}/activity`} className="text-xs font-semibold text-blue-600">View all</Link>
            </div>
            {activitiesLoading ? (
              <p className="mt-3 text-sm text-slate-500">Loading activity...</p>
            ) : activities.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No project activity yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {activities.slice(0, 3).map((activity) => (
                  <li key={activity.id} className="border-l-2 border-blue-100 pl-3">
                    <p className="text-sm font-medium text-slate-700">{activity.action.toLowerCase().replaceAll('_', ' ')}</p>
                    <p className="mt-1 text-xs text-slate-400">{new Date(activity.createdAt).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </PageFrame>
  )
}

function SummaryCard({ icon, label, value, to }: { icon: React.ReactNode; label: string; value: string; to: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 hover:bg-slate-50/50">
      <span className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-500">{icon}</span>
      <div>
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className="mt-0.5 text-xl font-bold text-slate-900">{value}</p>
      </div>
    </Link>
  )
}

export default ProjectOverviewPage
