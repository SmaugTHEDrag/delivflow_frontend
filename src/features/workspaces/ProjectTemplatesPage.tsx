import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, Plus, Search } from 'lucide-react'
import {
  useDeleteProjectTemplateMutation,
  useDuplicateProjectTemplateMutation,
  useGetWorkspaceQuery,
  useListProjectTemplatesQuery,
} from './workspaceApi'
import type { ProjectTemplate } from './workspaceTypes'
import ProjectTemplateDialog from './ProjectTemplateDialog'
import { EmptyState, PageFrame, PageHeader, Surface } from '@/components/AuthenticatedPage'
import ConfirmDialog from '@/components/ConfirmDialog'
import { getApiErrorMessage, isForbiddenError } from '@/utils/apiError'

function errorMessage(error: unknown) {
  return getApiErrorMessage(error, 'The operation could not be completed.')
}

function ProjectTemplatesPage() {
  const { workspaceId = '' } = useParams()
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<ProjectTemplate>()
  const [templateToDelete, setTemplateToDelete] = useState<ProjectTemplate | null>(null)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const { currentData: workspace, isLoading: workspaceLoading } = useGetWorkspaceQuery(workspaceId)
  const canManage = workspace?.currentUserRole === 'OWNER'
    || workspace?.currentUserRole === 'ADMIN'
  const skipTemplates = !workspaceId || (Boolean(workspace) && !canManage)
  const {
    currentData: templates = [],
    isLoading,
    isError,
    error: templatesError,
    refetch,
  } = useListProjectTemplatesQuery(workspaceId, { skip: skipTemplates })
  const [duplicateTemplate, duplicateState] = useDuplicateProjectTemplateMutation()
  const [deleteTemplate, deleteState] = useDeleteProjectTemplateMutation()
  const busy = duplicateState.isLoading || deleteState.isLoading

  const visibleTemplates = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    return templates.filter((template) =>
      !term
      || template.name.toLocaleLowerCase().includes(term)
      || (template.description ?? '').toLocaleLowerCase().includes(term)
      || template.defaultProjectName.toLocaleLowerCase().includes(term))
  }, [search, templates])

  function closeDialog() {
    setDialogOpen(false)
    setEditingTemplate(undefined)
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Workspace"
        title="Project templates"
        description="Reuse project defaults across this workspace."
        actions={canManage ? (
          <button
            type="button"
            onClick={() => {
              setEditingTemplate(undefined)
              setDialogOpen(true)
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus size={17} /> New template
          </button>
        ) : undefined}
      />

      {(isLoading || workspaceLoading) && <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">Loading templates...</div>}
      {!workspaceLoading && workspace && !canManage && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Project templates are available only to workspace owners and administrators.
        </div>
      )}
      {canManage && isError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {isForbiddenError(templatesError)
            ? 'You do not have permission to view project templates in this workspace.'
            : 'Templates could not be loaded.'}
          {!isForbiddenError(templatesError) && (
            <button type="button" onClick={() => void refetch()} className="ml-2 font-semibold underline">Try again</button>
          )}
        </div>
      )}
      {actionError && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {actionSuccess}
        </div>
      )}
      {!isLoading && !workspaceLoading && canManage && !isError && (
        <>
          <Surface className="p-4">
            <label className="relative block">
              <span className="sr-only">Search templates</span>
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search templates"
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>
          </Surface>
          {visibleTemplates.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title={templates.length === 0 ? 'No project templates yet' : 'No matching templates'}
                description={templates.length === 0
                  ? 'Create a template to reuse project defaults.'
                  : 'Try a different search.'}
              />
            </div>
          ) : (
            <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Project template list">
              {visibleTemplates.map((template) => (
                <article key={template.id} className="flex min-h-56 flex-col rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-500">
                      <Copy size={18} />
                    </span>
                    <Link
                      to={`/workspaces/${workspaceId}/project-templates/${template.id}`}
                      className="text-sm font-semibold text-blue-700 hover:underline"
                    >
                      View details
                    </Link>
                  </div>
                  <h2 className="mt-5 font-bold text-slate-950">{template.name}</h2>
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-500">
                    {template.description || 'No template description'}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    Default project: <span className="font-medium text-slate-700">{template.defaultProjectName}</span>
                  </p>
                  <p className="mt-auto pt-5 text-xs text-slate-400">
                    Updated {new Date(template.updatedAt).toLocaleDateString()}
                  </p>
                  {canManage && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditingTemplate(template)
                          setDialogOpen(true)
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setActionError('')
                          setActionSuccess('')
                          void duplicateTemplate({ workspaceId, templateId: template.id })
                            .unwrap()
                            .then(() => setActionSuccess(`"${template.name}" was duplicated.`))
                            .catch((error: unknown) => setActionError(errorMessage(error)))
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setTemplateToDelete(template)}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {dialogOpen && (
        <ProjectTemplateDialog
          workspaceId={workspaceId}
          template={editingTemplate}
          open={dialogOpen}
          onClose={closeDialog}
          onSaved={() => {
            closeDialog()
            setActionSuccess(editingTemplate
              ? 'Project template updated.'
              : 'Project template created.')
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(templateToDelete)}
        title="Delete project template"
        description={templateToDelete ? `Delete "${templateToDelete.name}"? Existing projects created from it will not be affected.` : ''}
        confirmLabel="Delete template"
        tone="danger"
        busy={deleteState.isLoading}
        onCancel={() => setTemplateToDelete(null)}
        onConfirm={() => {
          if (!templateToDelete) return
          const target = templateToDelete
          setActionError('')
          setActionSuccess('')
          void deleteTemplate({ workspaceId, templateId: target.id })
            .unwrap()
            .then(() => {
              setTemplateToDelete(null)
              setActionSuccess(`"${target.name}" was deleted.`)
            })
            .catch((error: unknown) => {
              setTemplateToDelete(null)
              setActionError(errorMessage(error))
            })
        }}
      />
    </PageFrame>
  )
}

export default ProjectTemplatesPage
