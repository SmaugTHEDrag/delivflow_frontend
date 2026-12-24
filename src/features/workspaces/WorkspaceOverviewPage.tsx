import { Link, useParams } from 'react-router-dom'
import { Archive, CheckCircle2, FolderKanban, PauseCircle, Users } from 'lucide-react'
import {
  useGetWorkspaceQuery,
  useGetWorkspaceStatisticsQuery,
  useListProjectsQuery,
  useListWorkspaceMembersQuery,
} from './workspaceApi'
import {
  useGetWorkspaceDeliverableInsightsQuery,
  useListWorkspaceActivityQuery,
} from './deliverableApi'
import { useGetWorkspaceFinancialInsightsQuery } from './invoiceApi'
import { formatCurrencyAmount } from '@/utils/currency'
import {
  PageFrame,
  PageHeader,
  Surface,
  StatusBadge,
  SummaryCard,
} from '@/components/AuthenticatedPage'

function WorkspaceOverviewPage() {
  const { workspaceId = '' } = useParams()
  const { currentData: workspace, isLoading: workspaceLoading, isError: workspaceError } =
    useGetWorkspaceQuery(workspaceId)
  const { currentData: projects, isLoading: projectsLoading, isError: projectsError } =
    useListProjectsQuery(workspaceId)
  const { currentData: members, isLoading: membersLoading, isError: membersError } =
    useListWorkspaceMembersQuery(workspaceId)
  const {
    currentData: statistics,
    isLoading: statisticsLoading,
    isError: statisticsError,
  } = useGetWorkspaceStatisticsQuery(workspaceId)
  const {
    currentData: deliverables,
    isLoading: deliverablesLoading,
    isError: deliverablesError,
  } = useGetWorkspaceDeliverableInsightsQuery(workspaceId)
  const {
    currentData: activities = [],
    isLoading: activityLoading,
    isError: activityError,
  } = useListWorkspaceActivityQuery(workspaceId)
  const {
    currentData: financials,
    isLoading: financialsLoading,
    isError: financialsError,
  } = useGetWorkspaceFinancialInsightsQuery(workspaceId, {
    skip: !workspace
      || (workspace.currentUserRole !== 'OWNER'
        && workspace.currentUserRole !== 'ADMIN'),
  })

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

      <Surface className="mb-5 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-950">Project statistics</h2>
            <p className="mt-1 text-xs text-slate-500">Current project totals across this workspace.</p>
          </div>
        </div>
        {statisticsError && (
          <p role="alert" className="mb-4 text-sm text-red-700">Project statistics could not be loaded.</p>
        )}
        {!statisticsLoading && !statisticsError && statistics?.totalProjects === 0 && (
          <p className="mb-4 text-sm text-slate-500">No projects in this workspace yet.</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard icon={<FolderKanban size={18} />} label="Total Projects" value={statisticsLoading ? '…' : statisticsError ? '—' : String(statistics?.totalProjects ?? 0)} detail="In this workspace" />
          <SummaryCard icon={<FolderKanban size={18} />} label="Active Projects" value={statisticsLoading ? '…' : statisticsError ? '—' : String(statistics?.activeProjects ?? 0)} detail="Currently active" />
          <SummaryCard icon={<CheckCircle2 size={18} />} label="Completed Projects" value={statisticsLoading ? '…' : statisticsError ? '—' : String(statistics?.completedProjects ?? 0)} detail="Completed" />
          <SummaryCard icon={<PauseCircle size={18} />} label="On Hold Projects" value={statisticsLoading ? '…' : statisticsError ? '—' : String(statistics?.onHoldProjects ?? 0)} detail="On hold" />
          <SummaryCard icon={<Archive size={18} />} label="Archived Projects" value={statisticsLoading ? '…' : statisticsError ? '—' : String(statistics?.archivedProjects ?? 0)} detail="Archived" />
        </div>
      </Surface>

      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Surface className="p-5">
          <h2 className="text-sm font-bold text-slate-950">Deliverable insights</h2>
          <p className="mt-1 text-xs text-slate-500">Status distribution across the workspace.</p>
          {deliverablesLoading && <p className="mt-5 text-sm text-slate-500">Loading deliverables...</p>}
          {deliverablesError && <p role="alert" className="mt-5 text-sm text-red-700">Deliverable insights could not be loaded.</p>}
          {!deliverablesLoading && !deliverablesError && deliverables && (
            <>
              {deliverables.totalDeliverables === 0 ? (
                <p className="mt-5 text-sm text-slate-500">No deliverables in this workspace yet.</p>
              ) : (
                <div className="mt-5 space-y-3">
                  {[
                    ['In review', deliverables.inReviewDeliverables, 'bg-blue-500'],
                    ['Changes requested', deliverables.changesRequestedDeliverables, 'bg-amber-500'],
                    ['Approved', deliverables.approvedDeliverables, 'bg-emerald-500'],
                    ['Draft', deliverables.draftDeliverables, 'bg-slate-400'],
                    ['Archived', deliverables.archivedDeliverables, 'bg-slate-700'],
                  ].map(([label, value, color]) => {
                    const count = Number(value)
                    const percentage = deliverables.totalDeliverables
                      ? Math.round((count / deliverables.totalDeliverables) * 100)
                      : 0
                    return (
                      <div key={String(label)}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-slate-600">{label}</span>
                          <span className="font-bold text-slate-800">{count}</span>
                        </div>
                        <div
                          className="h-2 overflow-hidden rounded-full bg-slate-100"
                          role="img"
                          aria-label={`${label}: ${count}, ${percentage}%`}
                        >
                          <div className={`h-full rounded-full ${String(color)}`} style={{ width: `${percentage}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </Surface>

        {(workspace.currentUserRole === 'OWNER' || workspace.currentUserRole === 'ADMIN') && (
          <Surface className="p-5">
            <h2 className="text-sm font-bold text-slate-950">Financial overview</h2>
            <p className="mt-1 text-xs text-slate-500">Issued invoices and active payments.</p>
            {financialsLoading && <p className="mt-5 text-sm text-slate-500">Loading financial insights...</p>}
            {financialsError && <p role="alert" className="mt-5 text-sm text-red-700">Financial insights could not be loaded.</p>}
            {!financialsLoading && !financialsError && financials && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <SummaryCard icon={<span>VND</span>} label="Total Invoiced" value={formatCurrencyAmount(financials.totalInvoiced, 'VND')} detail={financials.mixedCurrencies ? `Excludes ${financials.excludedCurrencyCodes.join(', ')}` : 'VND'} />
                <SummaryCard icon={<span>VND</span>} label="Outstanding" value={formatCurrencyAmount(financials.outstandingBalance, 'VND')} detail={`${financials.overdueInvoiceCount} overdue`} />
              </div>
            )}
          </Surface>
        )}
      </div>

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
          <SummaryCard icon={<Users size={18} />} label="Members" value={membersLoading ? '…' : membersError ? '—' : String(members?.length ?? 0)} detail={membersError ? 'Unavailable' : 'With workspace access'} />
          <Surface className="p-5">
            <h2 className="text-sm font-bold text-slate-950">Recent activity</h2>
            {activityLoading && <p className="mt-3 text-sm text-slate-500">Loading activity...</p>}
            {activityError && <p role="alert" className="mt-3 text-sm text-red-700">Activity could not be loaded.</p>}
            {!activityLoading && !activityError && activities.length === 0 && (
              <p className="mt-3 text-sm text-slate-500">No workspace activity yet.</p>
            )}
            {!activityLoading && !activityError && activities.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100">
                {activities.slice(0, 5).map((activity) => (
                  <li key={activity.id} className="py-3">
                    <p className="text-xs font-bold text-slate-800">{activity.action.toLowerCase().replaceAll('_', ' ').replace(/^\w/, (letter) => letter.toUpperCase())}</p>
                    <p className="mt-1 text-xs text-slate-500">{activity.userName ? `by ${activity.userName}` : 'System activity'}</p>
                    <time className="mt-1 block text-[11px] text-slate-400">{new Date(activity.createdAt).toLocaleString()}</time>
                  </li>
                ))}
              </ul>
            )}
          </Surface>
          <Surface className="p-5">
            <h2 className="text-sm font-bold text-slate-950">Attention needed</h2>
            {!deliverablesLoading && !deliverablesError && deliverables && deliverables.pendingClientReviews > 0 && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                {deliverables.pendingClientReviews} deliverable{deliverables.pendingClientReviews === 1 ? '' : 's'} pending client review
              </p>
            )}
            {(workspace.currentUserRole === 'OWNER' || workspace.currentUserRole === 'ADMIN')
              && !financialsLoading && !financialsError && financials && financials.overdueInvoiceCount > 0 && (
                <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {financials.overdueInvoiceCount} overdue invoice{financials.overdueInvoiceCount === 1 ? '' : 's'}
                </p>
              )}
            {!deliverablesLoading && !deliverablesError && deliverables?.pendingClientReviews === 0
              && (!(workspace.currentUserRole === 'OWNER' || workspace.currentUserRole === 'ADMIN')
                || (!financialsLoading && !financialsError && (!financials || financials.overdueInvoiceCount === 0))) && (
              <p className="mt-3 text-sm text-slate-500">Nothing currently needs attention.</p>
            )}
          </Surface>
        </aside>
      </div>
    </PageFrame>
  )
}

export default WorkspaceOverviewPage
