import { useState } from 'react'
import { z } from 'zod'
import {
  useCreateProjectFromTemplateMutation,
  useCreateProjectMutation,
  useListProjectTemplatesQuery,
} from './workspaceApi'
import type { Project } from './workspaceTypes'

const projectSchema = z.object({
  name: z.string().trim().min(1, 'Enter a project name.').max(200, 'Use 200 characters or fewer.'),
  description: z.string().trim().max(20000, 'Use 20,000 characters or fewer.'),
})

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data && 'message' in data && typeof data.message === 'string') {
      return data.message
    }
  }
  return 'Project could not be created. Please try again.'
}

function CreateProjectDialog({
  workspaceId,
  open,
  onClose,
  onCreated,
  initialTemplateId,
}: {
  workspaceId: string
  open: boolean
  onClose: () => void
  onCreated: (project: Project) => void
  initialTemplateId?: string
}) {
  const [createProject, { isLoading }] = useCreateProjectMutation()
  const [createProjectFromTemplate, templateCreationState] =
    useCreateProjectFromTemplateMutation()
  const {
    data: templates = [],
    isLoading: templatesLoading,
    isError: templatesError,
  } = useListProjectTemplatesQuery(workspaceId)
  const [nameOverride, setNameOverride] = useState<string | null>(null)
  const [descriptionOverride, setDescriptionOverride] = useState<string | null>(null)
  const [templateId, setTemplateId] = useState(initialTemplateId ?? '')
  const [validationError, setValidationError] = useState('')
  const [requestError, setRequestError] = useState('')
  const busy = isLoading || templateCreationState.isLoading
  const selectedTemplate = templates.find((item) => item.id === templateId)
  const name = nameOverride ?? selectedTemplate?.defaultProjectName ?? ''
  const description = descriptionOverride
    ?? selectedTemplate?.defaultProjectDescription
    ?? ''

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/30 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="create-project-title" className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <h2 id="create-project-title" className="text-lg font-semibold text-slate-900">Create project</h2>
        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            setValidationError('')
            setRequestError('')
            const result = projectSchema.safeParse({ name, description })
            if (!result.success) {
              setValidationError(result.error.issues[0]?.message ?? 'Check the form and try again.')
              return
            }
            const changes = {
              name: result.data.name,
              description: result.data.description || null,
            }
            const mutation = templateId
              ? createProjectFromTemplate({
                  workspaceId,
                  templateId,
                  changes,
                })
              : createProject({ workspaceId, ...changes })
            void mutation.unwrap().then(onCreated).catch((error: unknown) =>
              setRequestError(errorMessage(error)))
          }}
        >
          <label className="block text-sm font-medium text-slate-700">
            Project template
            <select
              value={templateId}
              disabled={busy || templatesLoading}
              onChange={(event) => {
                setTemplateId(event.target.value)
                setNameOverride(null)
                setDescriptionOverride(null)
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            >
              <option value="">No template</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>{template.name}</option>
              ))}
            </select>
            {templatesError && (
              <span className="mt-1 block text-xs text-red-600">
                Templates could not be loaded. You can still create a project directly.
              </span>
            )}
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Project name
            <input autoFocus value={name} onChange={(event) => setNameOverride(event.target.value)} maxLength={200} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="e.g. Website redesign" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Description <span className="font-normal text-slate-400">(optional)</span>
            <textarea value={description} onChange={(event) => setDescriptionOverride(event.target.value)} maxLength={20000} rows={3} className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          </label>
          {(validationError || requestError) && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{validationError || requestError}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={busy} onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={busy} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {busy ? 'Creating...' : 'Create project'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default CreateProjectDialog
