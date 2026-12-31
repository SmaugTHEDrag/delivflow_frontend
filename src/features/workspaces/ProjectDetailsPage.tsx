import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { z } from 'zod'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import { useGetWorkspaceQuery, useGetProjectQuery, useListProjectMembersQuery, useArchiveProjectMutation, useUpdateProjectMutation } from './workspaceApi'
import type { Member } from './workspaceTypes'
import { PageFrame, PageHeader, Surface, StatusBadge } from '@/components/AuthenticatedPage'
import ConfirmDialog from '@/components/ConfirmDialog'
import { getApiErrorMessage } from '@/utils/apiError'

const projectSchema = z.object({
  name: z.string().trim().min(1, 'Enter a project name.').max(200, 'Use 200 characters or fewer.'),
  description: z.string().max(20000, 'Use 20,000 characters or fewer.'),
})

function errorText(error: unknown) {
  return getApiErrorMessage(error, 'The request could not be completed. Please try again.')
}

function ProjectDetailsPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: project, isLoading, isError } =
    useGetProjectQuery({ workspaceId, projectId })
  const { currentData: members = [] } = useListProjectMembersQuery({ workspaceId, projectId })
  const [updateProject, updateState] = useUpdateProjectMutation()
  const [archiveProject, archiveState] = useArchiveProjectMutation()
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [actionError, setActionError] = useState('')

  const self = members.find((member: Member) => member.keycloakId === currentUser?.sub)
  const workspaceManager = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'
  const projectManager = self?.role === 'ADMIN' || self?.role === 'AGENCY_OWNER'
  const canManage = Boolean(workspaceManager || projectManager)
  const isArchived = project?.status === 'ARCHIVED'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError('')
    setActionError('')
    const form = new FormData(event.currentTarget)
    const parsed = projectSchema.safeParse({
      name: form.get('name'),
      description: form.get('description'),
    })
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Check the form and try again.')
      return
    }
    void updateProject({
      workspaceId,
      projectId,
      changes: {
        name: parsed.data.name,
        description: parsed.data.description,
      },
    }).unwrap().catch((error: unknown) => setActionError(errorText(error)))
  }

  if (isLoading) {
    return <main className="mx-auto max-w-[1180px] px-5 py-8 text-sm text-slate-500 md:px-8">Loading project...</main>
  }
  if (isError || !project) {
    return <main className="mx-auto max-w-[1180px] px-5 py-8 text-sm text-red-700 md:px-8">Project could not be loaded or is not accessible in this workspace.</main>
  }

  return (
    <PageFrame maxWidth="980px">
      <PageHeader
        eyebrow="Project"
        title="Details"
        description="Identity, description, and archive controls."
        actions={<StatusBadge tone={project.status === 'COMPLETED' ? 'emerald' : project.status === 'ON_HOLD' ? 'amber' : project.status === 'ARCHIVED' ? 'slate' : 'blue'}>{project.status.replaceAll('_', ' ')}</StatusBadge>}
      />
      <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="hidden border-l border-slate-200 pl-4 md:block" aria-label="Project detail sections">
          <a href="#project-information" className="-ml-[17px] block border-l-2 border-slate-950 py-2 pl-3 text-sm font-bold text-slate-950">Information</a>
          {canManage && !isArchived && <a href="#project-danger" className="mt-1 block py-2 pl-3 text-sm font-medium text-slate-500 hover:text-slate-900">Danger zone</a>}
        </nav>
        <div className="space-y-5">
      <Surface id="project-information" className="p-5 md:p-6">
        <h2 className="text-sm font-bold text-slate-950">Project information</h2>
        <p className="mt-1 text-xs text-slate-500">Changes are visible throughout this workspace.</p>
        <form key={project.id} onSubmit={submit} className="mt-4 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Name
            <input name="name" defaultValue={project.name} disabled={!canManage || isArchived || updateState.isLoading} maxLength={200} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Description
            <textarea name="description" defaultValue={project.description ?? ''} disabled={!canManage || isArchived || updateState.isLoading} maxLength={20000} rows={4} className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
          </label>
          <p className="text-xs text-slate-500">Created {new Date(project.createdAt).toLocaleDateString()}</p>
          {(validationError || actionError) && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{validationError || actionError}</p>}
          {updateState.isSuccess && <p role="status" className="text-sm text-emerald-700">Project details saved.</p>}
          {canManage && !isArchived && (
            <button type="submit" disabled={updateState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {updateState.isLoading ? 'Saving...' : 'Save changes'}
            </button>
          )}
        </form>
      </Surface>

      <div id="project-danger" className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {canManage && !isArchived && (
          <button
            type="button"
            disabled={archiveState.isLoading}
            onClick={() => setArchiveOpen(true)}
            className="rounded-lg border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {archiveState.isLoading ? 'Archiving...' : 'Archive project'}
          </button>
        )}
      </div>
        </div>
      </div>
      <ConfirmDialog
        open={archiveOpen}
        title="Archive project"
        description={`Archive "${project.name}"? Project data will be retained.`}
        confirmLabel="Archive project"
        tone="danger"
        busy={archiveState.isLoading}
        onCancel={() => setArchiveOpen(false)}
        onConfirm={() => {
          void archiveProject({ workspaceId, projectId }).unwrap()
            .then(() => setArchiveOpen(false))
            .catch((error: unknown) => {
              setArchiveOpen(false)
              setActionError(errorText(error))
            })
        }}
      />
    </PageFrame>
  )
}

export default ProjectDetailsPage
