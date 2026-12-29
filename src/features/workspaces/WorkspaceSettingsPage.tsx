import { useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { useArchiveWorkspaceMutation, useGetWorkspaceQuery, useUpdateWorkspaceMutation } from './workspaceApi'
import { PageFrame, PageHeader, Surface } from '@/components/AuthenticatedPage'
import ConfirmDialog from '@/components/ConfirmDialog'
import { getApiErrorMessage } from '@/utils/apiError'

const workspaceSettingsSchema = z.object({
  name: z.string().trim().min(1, 'Enter a workspace name.').max(160, 'Use 160 characters or fewer.'),
  slug: z.string().trim().min(1, 'Enter a workspace slug.').max(100, 'Use 100 characters or fewer.'),
})

function messageFromError(error: unknown) {
  return getApiErrorMessage(error, 'The request could not be completed. Please try again.')
}

function WorkspaceSettingsPage() {
  const { workspaceId = '' } = useParams()
  const navigate = useNavigate()
  const { currentData: workspace, isLoading, isError } = useGetWorkspaceQuery(workspaceId)
  const [updateWorkspace, updateState] = useUpdateWorkspaceMutation()
  const [archiveWorkspace, archiveState] = useArchiveWorkspaceMutation()
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [actionError, setActionError] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const canEdit = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'
  const canArchive = workspace?.currentUserRole === 'OWNER'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError('')
    setActionError('')
    const form = new FormData(event.currentTarget)
    const parsed = workspaceSettingsSchema.safeParse({
      name: form.get('name'),
      slug: form.get('slug'),
    })
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Check the form and try again.')
      return
    }
    void updateWorkspace({ workspaceId, changes: parsed.data })
      .unwrap()
      .catch((error: unknown) => setActionError(messageFromError(error)))
  }

  function cancelChanges() {
    formRef.current?.reset()
    setValidationError('')
    setActionError('')
  }

  if (isLoading) {
    return <main className="mx-auto max-w-3xl px-5 py-8 text-sm text-slate-500 md:px-8">Loading workspace settings...</main>
  }
  if (isError || !workspace) {
    return <main className="mx-auto max-w-3xl px-5 py-8 text-sm text-red-700 md:px-8">Workspace settings could not be loaded.</main>
  }

  return (
    <PageFrame maxWidth="980px">
      <PageHeader eyebrow="Workspace" title="Settings" description={`Configuration for ${workspace.name}.`} />
      <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="hidden border-l border-slate-200 pl-4 md:block" aria-label="Settings sections">
          <a href="#workspace-details" className="block border-l-2 border-slate-950 py-2 pl-3 text-sm font-bold text-slate-950 -ml-[17px]">Details</a>
          {canArchive && <a href="#archive-workspace" className="mt-1 block py-2 pl-3 text-sm font-medium text-slate-500 hover:text-slate-900">Danger zone</a>}
        </nav>
        <div className="space-y-5">
      <Surface id="workspace-details" className="p-5 md:p-6">
        <h2 className="text-sm font-bold text-slate-950">Workspace details</h2>
        <p className="mt-1 text-xs text-slate-500">Update the name and public slug used across this workspace.</p>
        <form ref={formRef} key={workspace.id} onSubmit={submit} className="mt-4 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Name
            <input name="name" defaultValue={workspace.name} disabled={!canEdit || updateState.isLoading} maxLength={160} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Slug
            <input name="slug" defaultValue={workspace.slug} disabled={!canEdit || updateState.isLoading} maxLength={100} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
          </label>
          <p className="text-xs text-slate-500">Workspace ID: {workspace.id}</p>
          {(validationError || actionError) && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{validationError || actionError}</p>}
          {updateState.isSuccess && <p role="status" className="text-sm text-emerald-700">Workspace settings saved.</p>}
          {canEdit && (
            <div className="flex justify-end gap-3">
              <button type="button" onClick={cancelChanges} disabled={updateState.isLoading} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" disabled={updateState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                {updateState.isLoading ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          )}
        </form>
      </Surface>

      {canArchive && (
        <Surface id="archive-workspace" className="border-red-200 p-5 md:p-6">
          <h2 className="text-sm font-bold text-red-800">Archive workspace</h2>
          <p className="mt-1 text-sm text-slate-500">This hides the workspace from active workspace lists while preserving its projects and records.</p>
          {archiveState.isError && <p role="alert" className="mt-3 text-sm text-red-700">{messageFromError(archiveState.error)}</p>}
          <button
            type="button"
            disabled={archiveState.isLoading}
            onClick={() => setArchiveOpen(true)}
            className="mt-4 rounded-lg border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {archiveState.isLoading ? 'Archiving...' : 'Archive workspace'}
          </button>
        </Surface>
      )}
        </div>
      </div>
      <ConfirmDialog
        open={archiveOpen}
        title="Archive workspace"
        description={`Archive "${workspace.name}"? Its projects and records will be retained.`}
        confirmLabel="Archive workspace"
        tone="danger"
        busy={archiveState.isLoading}
        onCancel={() => setArchiveOpen(false)}
        onConfirm={() => {
          void archiveWorkspace(workspaceId).unwrap()
            .then(() => navigate('/dashboard', { replace: true }))
            .catch(() => setArchiveOpen(false))
        }}
      />
    </PageFrame>
  )
}

export default WorkspaceSettingsPage
