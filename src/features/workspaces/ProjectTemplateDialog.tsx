import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import {
  useCreateProjectTemplateMutation,
  useUpdateProjectTemplateMutation,
} from './workspaceApi'
import type { ProjectTemplate } from './workspaceTypes'

const templateSchema = z.object({
  name: z.string().trim().min(1, 'Enter a template name.').max(200, 'Use 200 characters or fewer.'),
  description: z.string().trim().max(20000, 'Use 20,000 characters or fewer.'),
  defaultProjectName: z.string().trim().min(1, 'Enter a default project name.').max(200, 'Use 200 characters or fewer.'),
  defaultProjectDescription: z.string().trim().max(20000, 'Use 20,000 characters or fewer.'),
})

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data && 'message' in data && typeof data.message === 'string') {
      return data.message
    }
  }
  return 'The template could not be saved. Please try again.'
}

function ProjectTemplateDialog({
  workspaceId,
  template,
  open,
  onClose,
  onSaved,
}: {
  workspaceId: string
  template?: ProjectTemplate
  open: boolean
  onClose: () => void
  onSaved: (template: ProjectTemplate) => void
}) {
  const [createTemplate, createState] = useCreateProjectTemplateMutation()
  const [updateTemplate, updateState] = useUpdateProjectTemplateMutation()
  const [name, setName] = useState(template?.name ?? '')
  const [description, setDescription] = useState(template?.description ?? '')
  const [defaultProjectName, setDefaultProjectName] = useState(template?.defaultProjectName ?? '')
  const [defaultProjectDescription, setDefaultProjectDescription] =
    useState(template?.defaultProjectDescription ?? '')
  const [validationError, setValidationError] = useState('')
  const [requestError, setRequestError] = useState('')
  const isLoading = createState.isLoading || updateState.isLoading

  if (!open) return null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError('')
    setRequestError('')
    const result = templateSchema.safeParse({
      name,
      description,
      defaultProjectName,
      defaultProjectDescription,
    })
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message ?? 'Check the form and try again.')
      return
    }
    const changes = {
      name: result.data.name,
      description: result.data.description || null,
      defaultProjectName: result.data.defaultProjectName,
      defaultProjectDescription: result.data.defaultProjectDescription || null,
    }
    const mutation = template
      ? updateTemplate({
          workspaceId,
          templateId: template.id,
          changes,
        })
      : createTemplate({ workspaceId, changes })
    void mutation.unwrap().then(onSaved).catch((error: unknown) =>
      setRequestError(errorMessage(error)))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/30 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-template-title"
        className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
      >
        <h2 id="project-template-title" className="text-lg font-semibold text-slate-900">
          {template ? 'Edit project template' : 'Create project template'}
        </h2>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium text-slate-700">
            Template name
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={200}
              disabled={isLoading}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Description <span className="font-normal text-slate-400">(optional)</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={20000}
              rows={3}
              disabled={isLoading}
              className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Default project name
            <input
              value={defaultProjectName}
              onChange={(event) => setDefaultProjectName(event.target.value)}
              maxLength={200}
              disabled={isLoading}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Default project description <span className="font-normal text-slate-400">(optional)</span>
            <textarea
              value={defaultProjectDescription}
              onChange={(event) => setDefaultProjectDescription(event.target.value)}
              maxLength={20000}
              rows={3}
              disabled={isLoading}
              className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
          </label>
          {(validationError || requestError) && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {validationError || requestError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={isLoading} onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button type="submit" disabled={isLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {isLoading ? 'Saving...' : template ? 'Save changes' : 'Create template'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default ProjectTemplateDialog
