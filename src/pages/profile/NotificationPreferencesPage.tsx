import { useState } from 'react'
import {
  useGetNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
} from '@/features/workspaces/deliverableApi'
import type { NotificationPreferences } from '@/features/workspaces/deliverableTypes'
import { PageFrame, PageHeader, Surface } from '@/components/AuthenticatedPage'

const options: Array<{ key: keyof NotificationPreferences; title: string; description: string }> = [
  { key: 'projectActivity', title: 'Project activity', description: 'Notifications about project membership and project updates.' },
  { key: 'deliverableUpdates', title: 'Deliverable updates', description: 'Notifications when deliverables are submitted or updated.' },
  { key: 'clientReviews', title: 'Client reviews', description: 'Notifications for client review requests and decisions.' },
  { key: 'invoiceUpdates', title: 'Invoice updates', description: 'Notifications about invoices and payment activity.' },
  { key: 'workspaceActivity', title: 'Workspace activity', description: 'Notifications about workspace-level changes.' },
]

export default function NotificationPreferencesPage() {
  const { data, isLoading, isError, refetch } = useGetNotificationPreferencesQuery()
  const [updatePreferences, updateState] = useUpdateNotificationPreferencesMutation()
  const [draftValues, setDraftValues] = useState<NotificationPreferences | null>(null)
  const [feedback, setFeedback] = useState('')
  const values = draftValues ?? data ?? null

  if (isLoading) {
    return <main className="px-5 py-7 md:px-8"><p className="text-sm text-slate-500">Loading notification preferences...</p></main>
  }
  if (isError || !values) {
    return (
      <main className="px-5 py-7 md:px-8">
        <p className="text-sm text-red-600">Could not load notification preferences.</p>
        <button type="button" onClick={() => void refetch()} className="mt-3 text-sm font-semibold text-blue-600">Try again</button>
      </main>
    )
  }

  function save() {
    if (!values) return
    setFeedback('')
    void updatePreferences(values).unwrap()
      .then(() => {
        setDraftValues(null)
        setFeedback('Preferences saved.')
      })
      .catch(() => setFeedback('Preferences could not be saved.'))
  }

  return (
    <PageFrame maxWidth="980px">
      <PageHeader eyebrow="Account" title="Notification preferences" description="Choose which DelivFlow activity updates you receive." />
      <Surface className="divide-y divide-slate-100 p-5 md:p-6">
        {options.map((option) => (
          <label key={option.key} className="flex items-start justify-between gap-5 py-4 first:pt-0 last:pb-0">
            <span>
              <span className="block text-sm font-semibold text-slate-900">{option.title}</span>
              <span className="mt-1 block text-sm text-slate-500">{option.description}</span>
            </span>
            <input
              type="checkbox"
              checked={values[option.key]}
              onChange={(event) => setDraftValues({ ...values, [option.key]: event.target.checked })}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>
        ))}
        {feedback && <p role={updateState.isError ? 'alert' : 'status'} className={`pt-4 text-sm ${updateState.isError ? 'text-red-700' : 'text-emerald-700'}`}>{feedback}</p>}
        <div className="flex justify-end gap-3 pt-5">
          <button type="button" onClick={() => setDraftValues(null)} disabled={updateState.isLoading} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-60">Cancel</button>
          <button type="button" onClick={save} disabled={updateState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            {updateState.isLoading ? 'Saving...' : 'Save preferences'}
          </button>
        </div>
      </Surface>
    </PageFrame>
  )
}
