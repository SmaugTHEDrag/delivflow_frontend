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
import ConfirmDialog from '@/components/ConfirmDialog'
import { getApiErrorMessage, isForbiddenError } from '@/utils/apiError'

function errorMessage(error: unknown) {
  return getApiErrorMessage(error, 'The operation could not be completed.')
}

function ProjectTemplateDetailsPage() {
  const { workspaceId = '', templateId = '' } = useParams()
  const navigate = useNavigate()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const { currentData: workspace, isLoading: workspaceLoading } = useGetWorkspaceQuery(workspaceId)
  const canManage = workspace?.currentUserRole === 'OWNER'
    || workspace?.currentUserRole === 'ADMIN'
  const canCreateProject = workspace?.currentUserRole === 'OWNER'
  const {
    currentData: template,
    isLoading,
    isError,
    error: templateError,
  } = useGetProjectTemplateQuery(
    { workspaceId, templateId },
    { skip: !workspaceId || !templateId || (Boolean(workspace) && !canManage) },
  )
  const [duplicateTemplate, duplicateState] = useDuplicateProjectTemplateMutation()
  const [deleteTemplate, deleteState] = useDeleteProjectTemplateMutation()
  const busy = duplicateState.isLoading || deleteState.isLoading

  if (isLoading || workspaceLoading) {
    return <main className="mx-auto max-w-[980px] px-5 py-8 text-sm text-slate-500 md:px-8">Loading template...</main>
  }
  if (workspace && !canManage) {
    return (
      <main className="mx-auto max-w-[980px] px-5 py-8 text-sm text-amber-900 md:px-8">
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          Project templates are available only to workspace owners and administrators.
        </div>
      </main>
    )
  }
  if (isError || !template) {
    return (
      <main className="mx-auto max-w-[980px] px-5 py-8 text-sm text-red-700 md:px-8">
        {isForbiddenError(templateError)
          ? 'You do not have permission to view this project template.'
          : 'Template could not be loaded or is not accessible in this workspace.'}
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
                  onClick={() => setDeleteOpen(true)}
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
      <ConfirmDialog
        open={deleteOpen}
        title="Delete project template"
        description={`Delete "${template.name}"? Existing projects created from it will not be affected.`}
        confirmLabel="Delete template"
        tone="danger"
        busy={deleteState.isLoading}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setActionError('')
          setActionSuccess('')
          void deleteTemplate({ workspaceId, templateId }).unwrap()
            .then(() => navigate(`/workspaces/${workspaceId}/project-templates`, { replace: true }))
            .catch((error: unknown) => {
              setDeleteOpen(false)
              setActionError(errorMessage(error))
            })
        }}
      />
    </PageFrame>
  )
}

export default ProjectTemplateDetailsPage
