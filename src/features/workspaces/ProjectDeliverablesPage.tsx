import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import { useGetWorkspaceQuery, useGetProjectQuery, useListProjectMembersQuery } from './workspaceApi'
import {
  useCreateCommentMutation,
  useCreateDeliverableMutation,
  useDecideDeliverableMutation,
  useListCommentsQuery,
  useListDeliverablesQuery,
  useSubmitDeliverableMutation,
} from './deliverableApi'
import type { Deliverable, DeliverableVersion } from './deliverableTypes'

function errorText(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = (error as { data?: { message?: string } }).data
    if (data?.message) return data.message
  }
  return 'The request could not be completed.'
}

function ProjectDeliverablesPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: project } = useGetProjectQuery({ workspaceId, projectId })
  const { currentData: members = [] } = useListProjectMembersQuery({ workspaceId, projectId })
  const { data: deliverables = [], isLoading, isError } =
    useListDeliverablesQuery({ workspaceId, projectId })
  const [createDeliverable, createState] = useCreateDeliverableMutation()
  const [showCreate, setShowCreate] = useState(false)
  const [actionError, setActionError] = useState('')

  const self = members.find((member) => member.keycloakId === currentUser?.sub)
  const workspaceManager = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'
  const agencyRole = self?.role === 'ADMIN'
    || self?.role === 'AGENCY_OWNER'
    || self?.role === 'AGENCY_MEMBER'
    || self?.role === 'MEMBER'
  const canManage = workspaceManager || agencyRole

  function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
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
      .then(() => setShowCreate(false))
      .catch((error: unknown) => setActionError(errorText(error)))
  }

  if (isLoading) return <main className="mx-auto max-w-4xl px-5 py-8 text-sm text-slate-500 md:px-8">Loading deliverables...</main>
  if (isError) return <main className="mx-auto max-w-4xl px-5 py-8 text-sm text-red-700 md:px-8">Deliverables could not be loaded.</main>

  return (
    <main className="mx-auto max-w-4xl px-5 py-8 md:px-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Deliverables</h2>
          <p className="mt-1 text-sm text-slate-500">Submit versions and review client decisions.</p>
        </div>
        {canManage && project?.status !== 'ARCHIVED' && (
          <button type="button" onClick={() => setShowCreate(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
            New deliverable
          </button>
        )}
      </div>

      {showCreate && (
        <form onSubmit={submitCreate} className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <label className="block text-sm font-medium text-slate-700">
            Title
            <input name="title" maxLength={200} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Description
            <textarea name="description" maxLength={20000} rows={4} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Resource URL <span className="font-normal text-slate-500">(optional)</span>
            <input name="resourceUrl" type="url" maxLength={4096} placeholder="https://" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={createState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {createState.isLoading ? 'Creating...' : 'Create draft'}
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
          </div>
        </form>
      )}

      {deliverables.length === 0 ? (
        <section className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No deliverables yet.
        </section>
      ) : (
        <div className="mt-6 space-y-4">
          {deliverables.map((deliverable) => (
            <DeliverableCard
              key={deliverable.id}
              deliverable={deliverable}
              workspaceId={workspaceId}
              projectId={projectId}
              canManage={canManage}
              isClient={self?.role === 'CLIENT'}
            />
          ))}
        </div>
      )}
    </main>
  )
}

function DeliverableCard({
  deliverable,
  workspaceId,
  projectId,
  canManage,
  isClient,
}: {
  deliverable: Deliverable
  workspaceId: string
  projectId: string
  canManage: boolean
  isClient: boolean
}) {
  const [submitDeliverable, submitState] = useSubmitDeliverableMutation()
  const [actionError, setActionError] = useState('')
  const latest = deliverable.versions[deliverable.versions.length - 1]

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">{deliverable.title}</h3>
          {deliverable.description && <p className="mt-1 max-w-2xl text-sm text-slate-600">{deliverable.description}</p>}
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {deliverable.status.replaceAll('_', ' ')}
        </span>
      </div>
      {latest && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Version {latest.versionNo}</p>
          <p className="mt-1 text-sm text-slate-700">{latest.description}</p>
          {latest.resourceUrl && (
            <a href={latest.resourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-blue-700 hover:underline">
              Open resource
            </a>
          )}
          {latest.approval && (
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
              Decision: {latest.approval.decision.replaceAll('_', ' ')}
              {latest.approval.reason ? ` — ${latest.approval.reason}` : ''}
            </p>
          )}
          {deliverable.status === 'DRAFT' && canManage && (
            <button
              type="button"
              disabled={submitState.isLoading}
              onClick={() => {
                setActionError('')
                void submitDeliverable({ workspaceId, projectId, deliverableId: deliverable.id })
                  .unwrap()
                  .catch((error: unknown) => setActionError(errorText(error)))
              }}
              className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {submitState.isLoading ? 'Submitting...' : 'Submit for review'}
            </button>
          )}
          {latest.status === 'IN_REVIEW' && (
            <VersionReview
              workspaceId={workspaceId}
              projectId={projectId}
              deliverableId={deliverable.id}
              version={latest}
              isClient={isClient}
            />
          )}
        </div>
      )}
      {actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}
    </section>
  )
}

function VersionReview({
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
  const { data: comments = [] } = useListCommentsQuery({ workspaceId, projectId, deliverableId, versionId: version.id })
  const [createComment, commentState] = useCreateCommentMutation()
  const [decide, decideState] = useDecideDeliverableMutation()
  const [commentText, setCommentText] = useState('')
  const [changeReason, setChangeReason] = useState('')
  const [error, setError] = useState('')

  function addComment() {
    setError('')
    if (!commentText.trim()) return
    void createComment({ workspaceId, projectId, deliverableId, versionId: version.id, content: commentText })
      .unwrap()
      .then(() => setCommentText(''))
      .catch((error: unknown) => setError(errorText(error)))
  }

  function makeDecision(decision: 'APPROVE' | 'REQUEST_CHANGES') {
    setError('')
    void decide({ workspaceId, projectId, deliverableId, versionId: version.id, decision, reason: changeReason })
      .unwrap()
      .catch((error: unknown) => setError(errorText(error)))
  }

  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <h4 className="text-sm font-semibold text-slate-800">Comments</h4>
      {comments.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No comments yet.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <span className="font-semibold text-slate-800">{comment.userName}</span>
              <p className="mt-0.5 text-slate-600">{comment.content}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <input value={commentText} onChange={(event) => setCommentText(event.target.value)} placeholder="Add a comment" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="button" disabled={commentState.isLoading} onClick={addComment} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">Reply</button>
      </div>
      {isClient && (
        <div className="mt-4 rounded-lg border border-slate-200 p-3">
          <textarea value={changeReason} onChange={(event) => setChangeReason(event.target.value)} maxLength={10000} rows={2} placeholder="Change reason (required for requesting changes)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={decideState.isLoading} onClick={() => makeDecision('APPROVE')} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve</button>
            <button type="button" disabled={decideState.isLoading} onClick={() => makeDecision('REQUEST_CHANGES')} className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-800 disabled:opacity-50">Request changes</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </div>
  )
}

export default ProjectDeliverablesPage
