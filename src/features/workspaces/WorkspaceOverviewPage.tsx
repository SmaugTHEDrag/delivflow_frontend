import { Link, useNavigate, useParams } from 'react-router-dom'
import { useState } from 'react'
import { FolderKanban, Plus, Settings, Users } from 'lucide-react'
import { useGetWorkspaceQuery, useListProjectsQuery } from './workspaceApi'
import CreateProjectDialog from './CreateProjectDialog'
import type { Project } from './workspaceTypes'

function WorkspaceOverviewPage() {
  const { workspaceId = '' } = useParams()
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const { currentData: workspace, isLoading: workspaceLoading, isError: workspaceError } = useGetWorkspaceQuery(workspaceId)
  const { currentData: projects = [], isLoading: projectsLoading, isError } =
    useListProjectsQuery(workspaceId)
  const canCreateProject = workspace?.currentUserRole === 'OWNER'

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
      {workspaceLoading ? (
        <div className="text-sm text-slate-500">Loading workspace...</div>
      ) : workspaceError || !workspace ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Workspace could not be loaded. Check that you have access to it.
        </div>
      ) : (
        <>
          <p className="text-sm font-medium text-blue-600">Workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">{workspace?.name}</h1>
        </>
      )}

      <section className="mt-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Projects</h2>
            <p className="text-sm text-slate-500">Projects in this workspace</p>
          </div>
          <Link
            to={`/workspaces/${workspaceId}/members`}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users size={16} />
            Members
          </Link>
          <Link
            to={`/workspaces/${workspaceId}/settings`}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Settings size={16} />
            Settings
          </Link>
          {canCreateProject && (
            <button type="button" onClick={() => setCreateOpen(true)} className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              <Plus size={16} /> Create project
            </button>
          )}
        </div>

        {projectsLoading && (
          <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500">
            Loading projects...
          </div>
        )}
        {isError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Projects could not be loaded.
          </div>
        )}
        {!projectsLoading && !isError && projects.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <FolderKanban className="mx-auto text-slate-400" size={28} />
            <h3 className="mt-3 font-semibold text-slate-900">No projects yet</h3>
            <p className="mt-1 text-sm text-slate-500">Projects created in this workspace will appear here.</p>
          </div>
        )}
        {!projectsLoading && !isError && projects.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <Link
                key={project.id}
                to={`/workspaces/${workspaceId}/projects/${project.id}`}
                className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)] hover:border-blue-200"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <FolderKanban size={20} />
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">{project.name}</h3>
                <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{project.status.replaceAll('_', ' ')}</span>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                  {project.description || 'No project description'}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
      {createOpen && <CreateProjectDialog
        workspaceId={workspaceId}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(project: Project) => {
          setCreateOpen(false)
          navigate(`/workspaces/${workspaceId}/projects/${project.id}/members`)
        }}
      />}
    </main>
  )
}

export default WorkspaceOverviewPage
