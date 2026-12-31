import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useListProjectActivityQuery } from './deliverableApi'
import { PageFrame, PageHeader, Surface, EmptyState } from '@/components/AuthenticatedPage'
import PaginationControls from '@/components/PaginationControls'

const ACTIVITY_PAGE_SIZE = 50

function actionLabel(action: string) {
  return action.toLowerCase().replaceAll('_', ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

function actionDescription(activity: { action: string }) {
  const descriptions: Record<string, string> = {
    PROJECT_CREATED: 'Project created',
    PROJECT_UPDATED: 'Project details updated',
    PROJECT_ARCHIVED: 'Project archived',
    PROJECT_MEMBER_ADDED: 'Project member added',
    PROJECT_MEMBER_REMOVED: 'Project member removed',
    DELIVERABLE_CREATED: 'Deliverable draft created',
    DELIVERABLE_UPDATED: 'Deliverable updated',
    DELIVERABLE_SUBMITTED: 'Deliverable submitted for review',
    DELIVERABLE_REVISION_CREATED: 'Revision draft created',
    DELIVERABLE_REVISION_RESUBMITTED: 'Revision submitted for review',
    DELIVERABLE_COMMENTED: 'Comment added',
    DELIVERABLE_APPROVED: 'Deliverable approved',
    DELIVERABLE_CHANGES_REQUESTED: 'Changes requested',
    INVOICE_CREATED: 'Invoice draft created',
    INVOICE_UPDATED: 'Invoice details updated',
    INVOICE_DELETED: 'Invoice draft deleted',
    INVOICE_ISSUED: 'Invoice issued',
    INVOICE_VOIDED: 'Invoice voided',
    INVOICE_ITEM_ADDED: 'Invoice item added',
    INVOICE_ITEM_UPDATED: 'Invoice item updated',
    INVOICE_ITEM_REMOVED: 'Invoice item removed',
  }
  return descriptions[activity.action] ?? actionLabel(activity.action)
}

function ProjectActivityPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const [page, setPage] = useState(0)
  const { data: activities = [], isLoading, isError, refetch } =
    useListProjectActivityQuery(
      { workspaceId, projectId, page, size: ACTIVITY_PAGE_SIZE },
      { pollingInterval: 30000 },
    )

  if (isLoading) return <main className="mx-auto max-w-[1180px] px-5 py-8 text-sm text-slate-500 md:px-8">Loading activity...</main>
  if (isError) return (
    <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Activity could not be loaded.
        <button type="button" onClick={() => void refetch()} className="ml-3 font-semibold underline">Try again</button>
      </div>
    </main>
  )

  return (
    <PageFrame maxWidth="980px">
      <PageHeader
        eyebrow="Project"
        title="Activity"
        description="Updates refresh automatically every 30 seconds."
        actions={
          <button type="button" onClick={() => void refetch()} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />
      {activities.length === 0 ? (
        <EmptyState title="No project activity yet" description="Project updates and deliverable decisions will appear here." />
      ) : (
        <Surface className="px-5 py-2">
        <ol className="divide-y divide-slate-100">
          {activities.map((activity) => (
            <li key={activity.id} className="py-4">
              <div className="flex items-start gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                {activity.userAvatarUrl ? (
                  <img src={activity.userAvatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                    {(activity.userName?.charAt(0) ?? 'S').toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">{actionDescription(activity)}</p>
                  <p className="mt-1 text-xs text-slate-500">{activity.userName ? `by ${activity.userName}` : 'System activity'}</p>
                </div>
                <time className="hidden shrink-0 text-xs text-slate-400 sm:block">
                  {new Date(activity.createdAt).toLocaleString()}
                </time>
              </div>
            </li>
          ))}
        </ol>
        <PaginationControls
          page={page}
          pageSize={ACTIVITY_PAGE_SIZE}
          itemCount={activities.length}
          loading={isLoading}
          onPageChange={setPage}
        />
        </Surface>
      )}
    </PageFrame>
  )
}

export default ProjectActivityPage
