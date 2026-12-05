import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { z } from 'zod'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import { useGetWorkspaceQuery, useGetProjectQuery, useListProjectMembersQuery, useArchiveProjectMutation, useUpdateProjectMutation } from './workspaceApi'
import type { Member } from './workspaceTypes'

const projectSchema = z.object({
  name: z.string().trim().min(1, 'Enter a project name.').max(200, 'Use 200 characters or fewer.'),
  description: z.string().max(20000, 'Use 20,000 characters or fewer.'),
})

function errorText(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data && 'message' in data && typeof data.message === 'string') {
      return data.message
    }
  }
  return 'The request could not be completed. Please try again.'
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
    return <main className="mx-auto max-w-3xl px-5 py-8 text-sm text-slate-500 md:px-8">Loading project...</main>
  }
  if (isError || !project) {
    return <main className="mx-auto max-w-3xl px-5 py-8 text-sm text-red-700 md:px-8">Project could not be loaded or is not accessible in this workspace.</main>
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 md:px-8">
      <Link to={`/workspaces/${workspaceId}`} className="text-sm font-medium text-blue-600 hover:text-blue-700">
        ← {workspace?.name ?? 'Back to workspace'}
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-blue-600">Project details</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{project.name}</h1>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{project.status.replaceAll('_', ' ')}</span>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
        <h2 className="font-semibold text-slate-900">Project information</h2>
        <form key={project.id} onSubmit={submit} className="mt-4 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Name
            <input name="name" defaultValue={project.name} disabled={!canManage || isArchived || updateState.isLoading} maxLength={200} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Description
            <textarea name="description" defaultValue={project.description ?? ''} disabled={!canManage || isArchived || updateState.isLoading} maxLength={20000} rows={4} className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50" />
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
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Link to={`/workspaces/${workspaceId}/projects/${projectId}/members`} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          Manage project members
        </Link>
        {canManage && !isArchived && (
          <button
            type="button"
            disabled={archiveState.isLoading}
            onClick={() => {
              if (window.confirm(`Archive "${project.name}"? Project data will be retained.`)) {
                void archiveProject({ workspaceId, projectId }).unwrap()
                  .catch((error: unknown) => setActionError(errorText(error)))
              }
            }}
            className="rounded-lg border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {archiveState.isLoading ? 'Archiving...' : 'Archive project'}
          </button>
        )}
      </div>
    </main>
  )
}

export default ProjectDetailsPage
