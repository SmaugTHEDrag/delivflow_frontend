import { useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, FileText, Plus, Search, Upload } from 'lucide-react'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import { useGetWorkspaceQuery, useGetProjectQuery, useListProjectMembersQuery } from './workspaceApi'
import { useCreateDeliverableMutation, useListDeliverablesQuery } from './deliverableApi'
import type { Deliverable, DeliverableStatus } from './deliverableTypes'

type StatusFilter = 'ALL' | DeliverableStatus
type SortOption = 'RECENT' | 'NAME' | 'STATUS'

function errorText(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = (error as { data?: { message?: string } }).data
    if (data?.message) return data.message
  }
  return 'The request could not be completed.'
}

function StatusBadge({ status }: { status: DeliverableStatus }) {
  const classes = status === 'APPROVED'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : status === 'IN_REVIEW'
      ? 'border-blue-200 bg-blue-50 text-blue-700'
      : status === 'CHANGES_REQUESTED'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : status === 'ARCHIVED'
          ? 'border-slate-200 bg-slate-100 text-slate-600'
          : 'border-slate-200 bg-slate-50 text-slate-600'
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${classes}`}>
      {status.replaceAll('_', ' ')}
    </span>
  )
}

function ProjectDeliverablesPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: project } = useGetProjectQuery({ workspaceId, projectId })
  const { currentData: members = [] } = useListProjectMembersQuery({ workspaceId, projectId })
  const { data: deliverables = [], isLoading, isError, refetch } =
    useListDeliverablesQuery({ workspaceId, projectId })
  const [createDeliverable, createState] = useCreateDeliverableMutation()
  const [showCreate, setShowCreate] = useState(false)
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [sort, setSort] = useState<SortOption>('RECENT')

  const self = members.find((member) => member.keycloakId === currentUser?.sub)
  const workspaceManager = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'
  const agencyRole = self?.role === 'ADMIN'
    || self?.role === 'AGENCY_OWNER'
    || self?.role === 'AGENCY_MEMBER'
    || self?.role === 'MEMBER'
  const canManage = workspaceManager || agencyRole

  const visibleDeliverables = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    return deliverables
      .filter((deliverable) => status === 'ALL' || deliverable.status === status)
      .filter((deliverable) => {
        if (!term) return true
        const latest = deliverable.versions.at(-1)
        return deliverable.title.toLocaleLowerCase().includes(term)
          || (deliverable.description ?? '').toLocaleLowerCase().includes(term)
          || (latest?.description ?? '').toLocaleLowerCase().includes(term)
      })
      .sort((a, b) => {
        if (sort === 'NAME') return a.title.localeCompare(b.title)
        if (sort === 'STATUS') return a.status.localeCompare(b.status)
        return b.updatedAt.localeCompare(a.updatedAt)
      })
  }, [deliverables, search, sort, status])

  const summary = useMemo(() => ({
    total: deliverables.length,
    inReview: deliverables.filter((item) => item.status === 'IN_REVIEW').length,
    approved: deliverables.filter((item) => item.status === 'APPROVED').length,
    changesRequested: deliverables.filter((item) => item.status === 'CHANGES_REQUESTED').length,
  }), [deliverables])

  function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
    setSuccessMessage('')
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') ?? '').trim()
    const description = String(form.get('description') ?? '').trim()
    const resourceUrl = String(form.get('resourceUrl') ?? '').trim()
    if (!title || !description) {
      setActionError('Title and description are required.')
      return
    }
    void createDeliverable({ workspaceId, projectId, title, description, resourceUrl })
      .unwrap()
      .then(() => {
        setShowCreate(false)
        setSuccessMessage('Deliverable draft created.')
      })
      .catch((error: unknown) => setActionError(errorText(error)))
  }

  if (isLoading) {
    return (
      <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-slate-200" />
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-white" />)}
        </div>
        <div className="mt-5 h-64 animate-pulse rounded-xl bg-white" />
      </main>
    )
  }

  if (isError) {
    return (
      <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5">
          <p className="text-sm font-semibold text-red-800">Deliverables could not be loaded.</p>
          <button type="button" onClick={() => void refetch()} className="mt-3 rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100">
            Try again
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-7 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-blue-600">{project?.name ?? 'Project'}</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Deliverables</h1>
          <p className="mt-1 text-sm text-slate-500">Submit work for review and track client decisions.</p>
        </div>
        {canManage && project?.status !== 'ARCHIVED' && (
          <button
            type="button"
            onClick={() => {
              setActionError('')
              setSuccessMessage('')
              setShowCreate(true)
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
          >
            <Plus size={17} />
            Upload deliverable
          </button>
        )}
      </div>

      {successMessage && (
        <p role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {successMessage}
        </p>
      )}

      {showCreate && (
        <form onSubmit={submitCreate} className="mt-5 rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Create deliverable draft</h2>
              <p className="mt-1 text-sm text-slate-500">Add the first version details. It will remain private until submitted.</p>
            </div>
            <button type="button" aria-label="Close create deliverable form" onClick={() => setShowCreate(false)} className="rounded-lg px-2 py-1 text-xl leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              ×
            </button>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Title
              <input name="title" maxLength={200} disabled={createState.isLoading} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Resource URL <span className="font-normal text-slate-500">(optional)</span>
              <input name="resourceUrl" type="url" maxLength={4096} placeholder="https://" disabled={createState.isLoading} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
            </label>
            <label className="block text-sm font-medium text-slate-700 md:col-span-2">
              Description
              <textarea name="description" maxLength={20000} rows={3} disabled={createState.isLoading} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
            </label>
          </div>
          {actionError && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={createState.isLoading} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
              <Upload size={16} />
              {createState.isLoading ? 'Creating...' : 'Create draft'}
            </button>
            <button type="button" onClick={() => setShowCreate(false)} disabled={createState.isLoading} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Cancel
            </button>
          </div>
        </form>
      )}

      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard label="Total deliverables" value={summary.total} />
        <SummaryCard label="In review" value={summary.inReview} accent="blue" />
        <SummaryCard label="Approved" value={summary.approved} accent="emerald" />
        <SummaryCard label="Changes requested" value={summary.changesRequested} accent="amber" />
      </section>

      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px]">
          <label className="relative block">
            <span className="sr-only">Search deliverables</span>
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search deliverables"
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <select value={status} onChange={(event) => setStatus(event.target.value as StatusFilter)} aria-label="Filter by status" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="IN_REVIEW">In review</option>
            <option value="CHANGES_REQUESTED">Changes requested</option>
            <option value="APPROVED">Approved</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} aria-label="Sort deliverables" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
            <option value="RECENT">Recently updated</option>
            <option value="NAME">Name: A to Z</option>
            <option value="STATUS">Status</option>
          </select>
        </div>
      </section>

      {visibleDeliverables.length === 0 ? (
        <section className="mt-5 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileText size={28} className="mx-auto text-slate-400" />
          <p className="mt-3 font-semibold text-slate-800">
            {deliverables.length === 0 ? 'No deliverables yet' : 'No matching deliverables'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {deliverables.length === 0
              ? canManage
                ? 'Create the first draft to start the review process.'
                : 'No submitted deliverables are available for review.'
              : 'Try a different search or status filter.'}
          </p>
        </section>
      ) : (
        <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="divide-y divide-slate-100">
            {visibleDeliverables.map((deliverable) => (
              <DeliverableListItem
                key={deliverable.id}
                deliverable={deliverable}
                workspaceId={workspaceId}
                projectId={projectId}
                projectName={project?.name ?? 'Project'}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

function SummaryCard({ label, value, accent }: { label: string; value: number; accent?: 'blue' | 'emerald' | 'amber' }) {
  const dot = accent === 'blue'
    ? 'bg-blue-500'
    : accent === 'emerald'
      ? 'bg-emerald-500'
      : accent === 'amber'
        ? 'bg-amber-500'
        : 'bg-slate-400'
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <span className={`h-2 w-2 rounded-full ${dot}`} />
      </div>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  )
}

function DeliverableListItem({
  deliverable,
  workspaceId,
  projectId,
  projectName,
}: {
  deliverable: Deliverable
  workspaceId: string
  projectId: string
  projectName: string
}) {
  const latest = deliverable.versions.at(-1)
  const detailPath = `/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverable.id}`

  return (
    <article className="group px-4 py-4 transition hover:bg-slate-50/70 md:px-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={detailPath} className="truncate font-semibold text-slate-900 hover:text-blue-700">
              {deliverable.title}
            </Link>
            <StatusBadge status={deliverable.status} />
          </div>
          {deliverable.description && (
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{deliverable.description}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <FileText size={14} />
              {latest ? `Version ${latest.versionNo}` : 'No version'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={14} />
              Updated {new Date(deliverable.updatedAt).toLocaleDateString()}
            </span>
            <span>{projectName}</span>
          </div>
        </div>
        <Link
          to={detailPath}
          aria-label={`Open ${deliverable.title}`}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
        >
          View
          <ArrowUpRight size={15} />
        </Link>
      </div>
    </article>
  )
}

export default ProjectDeliverablesPage
