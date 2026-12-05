import { useParams } from 'react-router-dom'
import { useGetProjectQuery } from './workspaceApi'

function ProjectOverviewPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const { currentData: project, isLoading, isError } =
    useGetProjectQuery({ workspaceId, projectId })

  if (isLoading) {
    return <main className="mx-auto max-w-[1180px] px-5 py-6 text-sm text-slate-500 md:px-8">Loading project...</main>
  }
  if (isError || !project) {
    return <main className="mx-auto max-w-[1180px] px-5 py-6 text-sm text-red-700 md:px-8">Project could not be loaded or is not accessible in this workspace.</main>
  }

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-6 md:px-8">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Project overview</h2>
            <p className="mt-1 text-sm text-slate-500">
              {project.description || 'No project description'}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {project.status.replaceAll('_', ' ')}
          </span>
        </div>
      </section>
    </main>
  )
}

export default ProjectOverviewPage
