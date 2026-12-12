import { useParams } from 'react-router-dom'
import { useListProjectActivityQuery } from './deliverableApi'

function actionLabel(action: string) {
  return action.toLowerCase().replaceAll('_', ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

function ProjectActivityPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const { data: activities = [], isLoading, isError, refetch } =
    useListProjectActivityQuery({ workspaceId, projectId }, { pollingInterval: 30000 })

  if (isLoading) return <main className="mx-auto max-w-[1180px] px-5 py-8 text-sm text-slate-500 md:px-8">Loading activity...</main>
  if (isError) return <main className="mx-auto max-w-[1180px] px-5 py-8 text-sm text-red-700 md:px-8">Activity could not be loaded.</main>

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Project activity</h2>
          <p className="mt-1 text-sm text-slate-500">Updates refresh automatically every 30 seconds.</p>
        </div>
        <button type="button" onClick={() => void refetch()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700">Refresh</button>
      </div>
      {activities.length === 0 ? (
        <section className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No project activity yet.</section>
      ) : (
        <ol className="mt-6 space-y-3">
          {activities.map((activity) => (
            <li key={activity.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{actionLabel(activity.action)}</p>
                  <p className="mt-1 text-sm text-slate-500">{activity.userName ? `by ${activity.userName}` : 'System activity'}</p>
                </div>
                <time className="shrink-0 text-xs text-slate-400">
                  {new Date(activity.createdAt).toLocaleString()}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}

export default ProjectActivityPage
