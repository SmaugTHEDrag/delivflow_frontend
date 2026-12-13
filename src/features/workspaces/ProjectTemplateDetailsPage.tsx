import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  useDeleteProjectTemplateMutation,
  useDuplicateProjectTemplateMutation,
  useGetProjectTemplateQuery,
  useGetWorkspaceQuery,
} from './workspaceApi'
import ProjectTemplateDialog from './ProjectTemplateDialog'
import { PageFrame, PageHeader, Surface } from '@/components/AuthenticatedPage'

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data && 'message' in data && typeof data.message === 'string') {
      return data.message
    }
  }
  return 'The operation could not be completed.'
}

function ProjectTemplateDetailsPage() {
  const { workspaceId = '', templateId = '' } = useParams()
  const navigate = useNavigate()
  const [editOpen, setEditOpen] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const {
    currentData: template,
    isLoading,
    isError,
  } = useGetProjectTemplateQuery({ workspaceId, templateId })
  const [duplicateTemplate, duplicateState] = useDuplicateProjectTemplateMutation()
  const [deleteTemplate, deleteState] = useDeleteProjectTemplateMutation()
  const canManage = workspace?.currentUserRole === 'OWNER'
    || workspace?.currentUserRole === 'ADMIN'
  const canCreateProject = workspace?.currentUserRole === 'OWNER'
  const busy = duplicateState.isLoading || deleteState.isLoading

  if (isLoading) {
    return <main className="mx-auto max-w-[980px] px-5 py-8 text-sm text-slate-500 md:px-8">Loading template...</main>
  }
  if (isError || !template) {
    return (
      <main className="mx-auto max-w-[980px] px-5 py-8 text-sm text-red-700 md:px-8">
        Template could not be loaded or is not accessible in this workspace.
      </main>
    )
  }

  return (
    <PageFrame maxWidth="980px">
      <PageHeader
        eyebrow="Project template"
        title={template.name}
        description={template.description || 'No template description'}
        actions={
          <div className="flex flex-wrap gap-2">
            {canCreateProject && (
              <Link
                to={`/workspaces/${workspaceId}/projects?templateId=${template.id}`}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Create project
              </Link>
            )}
            {canManage && (
              <>
                <button type="button" disabled={busy} onClick={() => setEditOpen(true)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActionError('')
                    setActionSuccess('')
                    void duplicateTemplate({ workspaceId, templateId }).unwrap()
                      .then((duplicate) => {
                        setActionSuccess('Project template duplicated.')
                        navigate(`/workspaces/${workspaceId}/project-templates/${duplicate.id}`)
                      })
                      .catch((error: unknown) => setActionError(errorMessage(error)))
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`Delete "${template.name}"?`)) return
                    setActionError('')
                    setActionSuccess('')
                    void deleteTemplate({ workspaceId, templateId }).unwrap()
                      .then(() => navigate(`/workspaces/${workspaceId}/project-templates`, { replace: true }))
                      .catch((error: unknown) => setActionError(errorMessage(error)))
                  }}
                  className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        }
      />
      {actionError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{actionError}</p>}
      {actionSuccess && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{actionSuccess}</p>}
      <Surface className="p-5 md:p-6">
        <h2 className="text-sm font-bold text-slate-950">Default project configuration</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Project name</dt>
            <dd className="mt-1 text-sm text-slate-800">{template.defaultProjectName}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Project description</dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
              {template.defaultProjectDescription || 'No default description'}
            </dd>
          </div>
        </dl>
        <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
          Created {new Date(template.createdAt).toLocaleString()} · Updated {new Date(template.updatedAt).toLocaleString()}
        </div>
      </Surface>
      {editOpen && (
        <ProjectTemplateDialog
          workspaceId={workspaceId}
          template={template}
          open={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false)
            setActionSuccess('Project template updated.')
          }}
        />
      )}
    </PageFrame>
  )
}

export default ProjectTemplateDetailsPage
