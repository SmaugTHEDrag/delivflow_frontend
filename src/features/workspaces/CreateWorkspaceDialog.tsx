import { useState } from 'react'
import { z } from 'zod'
import { useCreateWorkspaceMutation } from './workspaceApi'
import type { Workspace } from './workspaceTypes'

const workspaceSchema = z.object({
  name: z.string().trim().min(1, 'Enter a workspace name.').max(160, 'Use 160 characters or fewer.'),
  slug: z.string().trim().max(100, 'Use 100 characters or fewer.'),
})

function getErrorMessage(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data) {
      const record = data as { message?: unknown; errors?: unknown }
      const baseMessage = typeof record.message === 'string' ? record.message : ''
      if (typeof record.errors === 'object' && record.errors !== null) {
        const firstFieldError = Object.values(record.errors as Record<string, unknown>)
          .find((value): value is string => typeof value === 'string' && value.trim().length > 0)
        if (firstFieldError) {
          return baseMessage ? `${baseMessage}: ${firstFieldError}` : firstFieldError
        }
      }
      if (baseMessage) {
        return baseMessage
      }
    }
  }
  return 'Workspace could not be created. Please try again.'
}

function CreateWorkspaceDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (workspace: Workspace) => void
}) {
  const [createWorkspace, { isLoading }] = useCreateWorkspaceMutation()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [validationError, setValidationError] = useState('')
  const [requestError, setRequestError] = useState('')

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/30 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="create-workspace-title" className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <h2 id="create-workspace-title" className="text-lg font-semibold text-slate-900">Create workspace</h2>
        <p className="mt-1 text-sm text-slate-500">Set up a shared space for your projects and team.</p>
        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            setValidationError('')
            setRequestError('')
            const result = workspaceSchema.safeParse({ name, slug })
            if (!result.success) {
              setValidationError(result.error.issues[0]?.message ?? 'Check the form and try again.')
              return
            }
            void createWorkspace({
              name: result.data.name,
              slug: result.data.slug || null,
            }).unwrap().then(onCreated).catch((error: unknown) => setRequestError(getErrorMessage(error)))
          }}
        >
          <label className="block text-sm font-medium text-slate-700">
            Workspace name
            <input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={160} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="e.g. Sunrise Studio" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Workspace URL slug <span className="font-normal text-slate-400">(optional)</span>
            <input value={slug} onChange={(event) => setSlug(event.target.value)} maxLength={100} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="generated from name if empty" />
          </label>
          {(validationError || requestError) && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{validationError || requestError}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={isLoading} onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={isLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
              {isLoading ? 'Creating...' : 'Create workspace'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default CreateWorkspaceDialog
