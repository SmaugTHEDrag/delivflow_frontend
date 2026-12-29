import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, ExternalLink, FileText, MessageSquare, Send } from 'lucide-react'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import { useGetWorkspaceQuery, useGetProjectQuery, useListProjectMembersQuery } from './workspaceApi'
import {
  useCreateCommentMutation,
  useDecideDeliverableMutation,
  useGetDeliverableQuery,
  useListCommentsQuery,
  useSubmitDeliverableMutation,
  useUpdateDeliverableMutation,
} from './deliverableApi'
import type { DeliverableVersion } from './deliverableTypes'
import { PageFrame, PageHeader, StatusBadge as PageStatusBadge } from '@/components/AuthenticatedPage'
import ConfirmDialog from '@/components/ConfirmDialog'
import { getApiErrorMessage } from '@/utils/apiError'

function errorText(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = (error as { data?: { message?: string } }).data
    if (data?.message) return data.message
  }
  return 'The request could not be completed.'
}

function ProjectDeliverableDetailPage() {
  const { workspaceId = '', projectId = '', deliverableId = '' } = useParams()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: project } = useGetProjectQuery({ workspaceId, projectId })
  const { currentData: members = [] } = useListProjectMembersQuery({ workspaceId, projectId })
  const { data: deliverable, isLoading, isError, refetch } =
    useGetDeliverableQuery({ workspaceId, projectId, deliverableId })
  const [submitDeliverable, submitState] = useSubmitDeliverableMutation()
  const [updateDeliverable, updateState] = useUpdateDeliverableMutation()
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editResourceUrl, setEditResourceUrl] = useState('')

  const self = members.find((member) => member.keycloakId === currentUser?.sub)
  const workspaceManager = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'
  const agencyRole = self?.role === 'ADMIN'
    || self?.role === 'AGENCY_OWNER'
    || self?.role === 'AGENCY_MEMBER'
    || self?.role === 'MEMBER'
  const canManage = workspaceManager || agencyRole
  const isClient = self?.role === 'CLIENT'

  if (isLoading) {
    return (
      <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
        <div className="h-5 w-64 animate-pulse rounded bg-slate-200" />
        <div className="mt-5 h-9 w-80 animate-pulse rounded-lg bg-slate-200" />
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-96 animate-pulse rounded-xl bg-white" />
          <div className="h-64 animate-pulse rounded-xl bg-white" />
        </div>
      </main>
    )
  }

  if (isError || !deliverable) {
    return (
      <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5">
          <p className="text-sm font-semibold text-red-800">Deliverable could not be loaded.</p>
          <button type="button" onClick={() => void refetch()} className="mt-3 rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100">
            Try again
          </button>
        </div>
      </main>
    )
  }

  const detail = deliverable
  const latest = [...detail.versions].sort((a, b) => b.versionNo - a.versionNo)[0]
  function startEditing() {
    setActionError('')
    setSuccessMessage('')
    setEditTitle(detail.title)
    setEditDescription(detail.status === 'CHANGES_REQUESTED' && latest
      ? latest.description
      : detail.description ?? latest?.description ?? '')
    setEditResourceUrl(latest?.resourceUrl ?? '')
    setEditing(true)
  }
  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
    setSuccessMessage('')
    if (!editTitle.trim() || !editDescription.trim()) {
      setActionError('Title and description are required.')
      return
    }
    void updateDeliverable({
      workspaceId,
      projectId,
      deliverableId: detail.id,
      title: editTitle,
      description: editDescription,
      resourceUrl: editResourceUrl,
    })
      .unwrap()
      .then(() => {
        setEditing(false)
        setSuccessMessage(detail.status === 'CHANGES_REQUESTED'
          ? 'Revision draft created and ready to submit.'
          : 'Draft updated.')
      })
      .catch((error: unknown) => setActionError(errorText(error)))
  }
  const submitDraft = () => {
    setActionError('')
    setSuccessMessage('')
    void submitDeliverable({ workspaceId, projectId, deliverableId })
      .unwrap()
      .then(() => setSuccessMessage('Deliverable submitted for review.'))
      .catch((error: unknown) => setActionError(errorText(error)))
  }

  return (
    <PageFrame>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <Link to={`/workspaces/${workspaceId}/projects/${projectId}/deliverables`} className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-blue-700">
          <ArrowLeft size={16} />
          Deliverables
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate text-slate-700">{deliverable.title}</span>
      </nav>

      <div className="mt-4">
      <PageHeader
        eyebrow={project?.name ?? 'Project'}
        title={deliverable.title}
        description="Deliverable review, versions, comments, and decisions."
        actions={
          <>
            <PageStatusBadge tone={deliverable.status === 'APPROVED' ? 'emerald' : deliverable.status === 'IN_REVIEW' ? 'blue' : deliverable.status === 'CHANGES_REQUESTED' ? 'amber' : 'slate'}>
              {deliverable.status.replaceAll('_', ' ')}
            </PageStatusBadge>
            {canManage && (
              <>
                {(deliverable.status === 'DRAFT' || deliverable.status === 'CHANGES_REQUESTED') && (
                  <button
                    type="button"
                    onClick={startEditing}
                    disabled={updateState.isLoading}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {deliverable.status === 'CHANGES_REQUESTED' ? 'Edit revision' : 'Edit draft'}
                  </button>
                )}
                {(deliverable.status === 'DRAFT'
                  || (deliverable.status === 'CHANGES_REQUESTED'
                    && latest?.status === 'DRAFT')) && (
                  <button
                    type="button"
                    disabled={submitState.isLoading || editing}
                    onClick={submitDraft}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send size={16} />
                    {submitState.isLoading ? 'Submitting...' : 'Submit for review'}
                  </button>
                )}
              </>
            )}
          </>
        }
      />
      </div>

      {(actionError || successMessage) && (
        <p role={actionError ? 'alert' : 'status'} className={`mt-5 rounded-lg border px-4 py-3 text-sm ${actionError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          {actionError || successMessage}
        </p>
      )}

      {editing && canManage && (
        <form onSubmit={saveEdit} className="mt-5 rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">
                {deliverable.status === 'CHANGES_REQUESTED' ? 'Edit revision' : 'Edit draft'}
              </h2>
              {deliverable.status === 'CHANGES_REQUESTED' && (
                <p className="mt-1 text-sm text-slate-500">This creates or updates the next draft version; the previous review remains unchanged.</p>
              )}
            </div>
            <button type="button" onClick={() => setEditing(false)} disabled={updateState.isLoading} className="rounded px-2 text-xl leading-none text-slate-400 hover:text-slate-700">
              ×
            </button>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Title
              <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={200} disabled={updateState.isLoading} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Resource URL <span className="font-normal text-slate-500">(optional)</span>
              <input type="url" value={editResourceUrl} onChange={(event) => setEditResourceUrl(event.target.value)} maxLength={4096} disabled={updateState.isLoading} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
            </label>
            <label className="block text-sm font-medium text-slate-700 md:col-span-2">
              Description
              <textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={20000} rows={4} disabled={updateState.isLoading} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={updateState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {updateState.isLoading ? 'Saving...' : 'Save revision'}
            </button>
            <button type="button" onClick={() => setEditing(false)} disabled={updateState.isLoading} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Overview</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">
              {deliverable.description || 'No description provided.'}
            </p>
            <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Project</dt>
                <dd className="mt-1 text-sm font-medium text-slate-700">{project?.name ?? 'Project'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Current version</dt>
                <dd className="mt-1 text-sm font-medium text-slate-700">{latest ? `Version ${latest.versionNo}` : 'Not created'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Uploaded</dt>
                <dd className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-700">
                  <CalendarDays size={15} className="text-slate-400" />
                  {new Date(deliverable.createdAt).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Last updated</dt>
                <dd className="mt-1 text-sm text-slate-700">{new Date(deliverable.updatedAt).toLocaleString()}</dd>
              </div>
            </dl>
          </section>

          {latest && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">Current resource</h2>
                  <p className="mt-1 text-sm text-slate-500">Version {latest.versionNo}</p>
                </div>
                {latest.resourceUrl && (
                  <a href={latest.resourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">
                    Open resource
                    <ExternalLink size={15} />
                  </a>
                )}
              </div>
              <div className="mt-4 flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 shadow-sm">
                  <FileText size={20} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{latest.description}</p>
                  {latest.resourceUrl
                    ? <p className="mt-1 truncate text-xs text-slate-500">{latest.resourceUrl}</p>
                    : <p className="mt-1 text-xs text-slate-500">No resource URL was attached.</p>}
                </div>
              </div>
            </section>
          )}

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Version history</h2>
            {deliverable.versions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No versions have been created.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {[...deliverable.versions].sort((a, b) => b.versionNo - a.versionNo).map((version) => (
                  <VersionItem key={version.id} version={version} current={latest?.id === version.id} members={members} />
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          {latest ? (
            <ReviewPanel
              workspaceId={workspaceId}
              projectId={projectId}
              deliverableId={deliverable.id}
              version={latest}
              isClient={isClient}
            />
          ) : (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Review</h2>
              <p className="mt-2 text-sm text-slate-500">Submit a version before review can begin.</p>
            </section>
          )}
        </aside>
      </div>
    </PageFrame>
  )
}

function VersionItem({
  version,
  current,
  members,
}: {
  version: DeliverableVersion
  current: boolean
  members: Array<{ userId: string; fullName: string }>
}) {
  const uploaderId = version.submittedByUserId ?? version.createdByUserId
  const uploader = members.find((member) => member.userId === uploaderId)?.fullName
  return (
    <li className={`rounded-lg border p-4 ${current ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-slate-900">Version {version.versionNo}</p>
            {current && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700">Current</span>}
          </div>
          <p className="mt-1 text-sm text-slate-600">{version.description}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>{new Date(version.submittedAt ?? version.createdAt).toLocaleString()}</span>
            {uploader && <span>Added by {uploader}</span>}
            <span>{version.status.replaceAll('_', ' ')}</span>
          </div>
        </div>
        {version.resourceUrl && (
          <a href={version.resourceUrl} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:border-blue-200 hover:bg-white hover:text-blue-700">
            Open
          </a>
        )}
      </div>
    </li>
  )
}

function ReviewPanel({
  workspaceId,
  projectId,
  deliverableId,
  version,
  isClient,
}: {
  workspaceId: string
  projectId: string
  deliverableId: string
  version: DeliverableVersion
  isClient: boolean
}) {
  const { data: comments = [], isLoading, isError, refetch } =
    useListCommentsQuery({ workspaceId, projectId, deliverableId, versionId: version.id })
  const [createComment, commentState] = useCreateCommentMutation()
  const [decide, decideState] = useDecideDeliverableMutation()
  const [commentText, setCommentText] = useState('')
  const [changeReason, setChangeReason] = useState('')
  const [pendingDecision, setPendingDecision] = useState<'APPROVE' | 'REQUEST_CHANGES' | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function addComment() {
    setError('')
    setSuccess('')
    if (!commentText.trim()) {
      setError('Enter a comment.')
      return
    }
    void createComment({ workspaceId, projectId, deliverableId, versionId: version.id, content: commentText })
      .unwrap()
      .then(() => {
        setCommentText('')
        setSuccess('Comment added.')
      })
      .catch((error: unknown) => setError(errorText(error)))
  }

  function makeDecision(decision: 'APPROVE' | 'REQUEST_CHANGES') {
    setError('')
    setSuccess('')
    if (decision === 'REQUEST_CHANGES' && !changeReason.trim()) {
      setError('A change reason is required.')
      return
    }
    setPendingDecision(decision)
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <MessageSquare size={18} className="text-blue-600" />
        <h2 className="font-semibold text-slate-900">Review and comments</h2>
      </div>
      <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Review status</p>
        <p className="mt-1 text-sm font-medium text-slate-700">{version.status.replaceAll('_', ' ')}</p>
      </div>
      {version.approval && (
        <div className="mt-3 rounded-lg border border-slate-200 px-3 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Final feedback</p>
          <p className="mt-1 text-sm font-medium text-slate-800">{version.approval.decision.replaceAll('_', ' ')}</p>
          {version.approval.reason && <p className="mt-1 text-sm text-slate-600">{version.approval.reason}</p>}
        </div>
      )}

      <div className="mt-4">
        {isLoading && <p className="text-sm text-slate-500">Loading comments...</p>}
        {isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-sm text-red-700">Comments could not be loaded.</p>
            <button type="button" onClick={() => void refetch()} className="mt-2 text-xs font-semibold text-red-700 hover:underline">Try again</button>
          </div>
        )}
        {!isLoading && !isError && comments.length === 0 && (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-sm text-slate-500">No comments yet.</p>
        )}
        {!isLoading && !isError && comments.length > 0 && (
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {comments.map((comment) => (
              <article key={comment.id} className="rounded-lg bg-slate-50 px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-800">{comment.userName}</p>
                  <time className="text-[11px] text-slate-400">{new Date(comment.createdAt).toLocaleString()}</time>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-slate-600">{comment.content}</p>
              </article>
            ))}
          </div>
        )}
      </div>

      {version.status === 'IN_REVIEW' && (
        <>
          <div className="mt-4">
            <label className="text-xs font-semibold text-slate-600" htmlFor={`comment-${version.id}`}>Add comment</label>
            <textarea
              id={`comment-${version.id}`}
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              maxLength={10000}
              rows={3}
              placeholder="Write a comment..."
              disabled={commentState.isLoading}
              className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
            <button type="button" disabled={commentState.isLoading || !commentText.trim()} onClick={addComment} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
              {commentState.isLoading ? 'Adding...' : 'Add comment'}
            </button>
          </div>

          {isClient && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <label className="text-xs font-semibold text-slate-600" htmlFor={`reason-${version.id}`}>Change reason</label>
              <textarea
                id={`reason-${version.id}`}
                value={changeReason}
                onChange={(event) => setChangeReason(event.target.value)}
                maxLength={10000}
                rows={2}
                placeholder="Required when requesting changes"
                disabled={decideState.isLoading}
                className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" disabled={decideState.isLoading} onClick={() => makeDecision('APPROVE')} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                  Approve
                </button>
                <button type="button" disabled={decideState.isLoading} onClick={() => makeDecision('REQUEST_CHANGES')} className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50">
                  Request changes
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {(error || success) && (
        <p role={error ? 'alert' : 'status'} className={`mt-3 rounded-lg px-3 py-2 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
          {error || success}
        </p>
      )}
      <ConfirmDialog
        open={Boolean(pendingDecision)}
        title={pendingDecision === 'APPROVE' ? 'Approve deliverable' : 'Request changes'}
        description="Confirm this final decision? It cannot be changed."
        confirmLabel={pendingDecision === 'APPROVE' ? 'Approve' : 'Request changes'}
        tone={pendingDecision === 'APPROVE' ? 'primary' : 'danger'}
        busy={decideState.isLoading}
        onCancel={() => setPendingDecision(null)}
        onConfirm={() => {
          if (!pendingDecision) return
          const decision = pendingDecision
          void decide({ workspaceId, projectId, deliverableId, versionId: version.id, decision, reason: changeReason })
            .unwrap()
            .then(() => {
              setPendingDecision(null)
              setSuccess(decision === 'APPROVE' ? 'Deliverable approved.' : 'Changes requested.')
            })
            .catch((err: unknown) => {
              setPendingDecision(null)
              setError(getApiErrorMessage(err, 'The decision could not be recorded.'))
            })
        }}
      />
    </section>
  )
}

export default ProjectDeliverableDetailPage
