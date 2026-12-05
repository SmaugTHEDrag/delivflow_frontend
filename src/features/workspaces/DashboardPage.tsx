import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { FolderKanban, Plus, Users } from 'lucide-react'
import CreateWorkspaceDialog from './CreateWorkspaceDialog'
import { useListProjectsQuery, useListWorkspacesQuery } from './workspaceApi'
import type { Workspace } from './workspaceTypes'

function DashboardPage() {
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const { currentData: workspaces = [], isLoading, isError } = useListWorkspacesQuery()
  const selectedWorkspace = workspaces[0]
  const { currentData: projects = [], isLoading: projectsLoading, isError: projectsError } =
    useListProjectsQuery(selectedWorkspace?.id ?? '', { skip: !selectedWorkspace })

  return (
    <main className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm font-medium text-blue-600">Workspace overview</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Welcome back</h1>
        </div>
        {!isLoading && !isError && workspaces.length > 0 && (
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Plus size={16} /> Create workspace
            </button>
            <Link to={`/workspaces/${selectedWorkspace.id}`} className="text-sm font-semibold text-blue-600 hover:text-blue-700">
              Open workspace
            </Link>
          </div>
        )}
      </div>

      {isLoading && (
        <div className="mt-6 rounded-2xl bg-white p-10 text-center text-sm text-slate-500">
          Loading workspaces...
        </div>
      )}
      {isError && (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Workspaces could not be loaded.
        </div>
      )}
      {!isLoading && !isError && workspaces.length === 0 && (
        <section className="mt-6 rounded-2xl border border-slate-200/70 bg-white p-10 text-center shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Plus size={24} />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Create your first workspace</h2>
          <p className="mt-2 text-sm text-slate-500">
            A workspace keeps projects, deliverables, and team members together.
          </p>
          <button type="button" onClick={() => setCreateOpen(true)} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            <Plus size={17} /> Create workspace
          </button>
        </section>
      )}
      {!isLoading && !isError && workspaces.length > 0 && (
        <>
          <section className="mt-6 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">
                  {selectedWorkspace.name.charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Selected workspace</p>
                  <h2 className="font-semibold text-slate-900">{selectedWorkspace.name}</h2>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/workspaces/${selectedWorkspace.id}/members`} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Users size={16} /> Members</Link>
                <Link to={`/workspaces/${selectedWorkspace.id}/settings`} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Settings</Link>
              </div>
            </div>
          </section>
          {workspaces.length > 1 && (
            <section className="mt-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-700">Your workspaces</h2>
              <div className="flex flex-wrap gap-2">
                {workspaces.map((workspace) => (
                  <WorkspaceChoice key={workspace.id} workspace={workspace} />
                ))}
              </div>
            </section>
          )}
          <section className="mt-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Projects</h2>
                <p className="text-sm text-slate-500">Projects available in {selectedWorkspace.name}</p>
              </div>
              <Link to={`/workspaces/${selectedWorkspace.id}/projects`} className="text-sm font-semibold text-blue-600 hover:text-blue-700">View all</Link>
            </div>
            {projectsLoading && <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">Loading projects...</div>}
            {projectsError && <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Projects could not be loaded.</div>}
            {!projectsLoading && !projectsError && projects.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <FolderKanban className="mx-auto text-slate-400" size={26} />
                <p className="mt-2 font-semibold text-slate-800">No projects yet</p>
                <Link to={`/workspaces/${selectedWorkspace.id}/projects`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-blue-600"><Plus size={15} /> Create a project</Link>
              </div>
            )}
            {!projectsLoading && !projectsError && projects.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {projects.slice(0, 3).map((project) => (
                  <Link key={project.id} to={`/workspaces/${selectedWorkspace.id}/projects/${project.id}`} className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)] hover:border-blue-200">
                    <FolderKanban size={20} className="text-blue-600" />
                    <h3 className="mt-3 font-semibold text-slate-900">{project.name}</h3>
                    <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{project.status.replaceAll('_', ' ')}</span>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-500">{project.description || 'No project description'}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      {createOpen && <CreateWorkspaceDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(workspace: Workspace) => {
          setCreateOpen(false)
          navigate(`/workspaces/${workspace.id}`, { replace: true })
        }}
      />}
    </main>
  )
}

function WorkspaceChoice({ workspace }: { workspace: Workspace }) {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(`/workspaces/${workspace.id}`)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:border-blue-300 hover:text-blue-700">
      {workspace.name}
    </button>
  )
}

export default DashboardPage
