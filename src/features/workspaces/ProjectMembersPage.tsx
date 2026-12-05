import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import MemberDialog from './MemberDialog'
import MemberList from './MemberList'
import type { Member } from './workspaceTypes'
import {
  useAssignProjectMemberMutation,
  useGetWorkspaceQuery,
  useGetProjectQuery,
  useListProjectMembersQuery,
  useListWorkspaceMembersQuery,
  useRemoveProjectMemberMutation,
  useUpdateProjectMemberRoleMutation,
} from './workspaceApi'

function ProjectMembersPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const [open, setOpen] = useState(false)
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: project, isLoading: projectLoading, isError: projectError } =
    useGetProjectQuery({ workspaceId, projectId })
  const { currentData: workspaceMembers = [] } = useListWorkspaceMembersQuery(workspaceId)
  const { currentData: projectMembers = [], isLoading, isError } =
    useListProjectMembersQuery({ workspaceId, projectId })
  const [assignMember, assignState] = useAssignProjectMemberMutation()
  const [updateRole, updateState] = useUpdateProjectMemberRoleMutation()
  const [removeMember, removeState] = useRemoveProjectMemberMutation()

  const isProjectAdmin = projectMembers.some((member) =>
    member.keycloakId === currentUser?.sub
    && (member.role === 'ADMIN' || member.role === 'AGENCY_OWNER'))
  const canManage = project?.status !== 'ARCHIVED' && (workspace?.currentUserRole === 'OWNER'
    || workspace?.currentUserRole === 'ADMIN'
    || isProjectAdmin)

  const availableMembers = workspaceMembers
    .filter((member) => !projectMembers.some((projectMember) => projectMember.userId === member.userId))
    .map((member) => ({ value: member.userId, label: `${member.fullName} (${member.email})` }))

  const errorMessage = (error: unknown) => {
    if (typeof error === 'object' && error && 'data' in error) {
      const data = (error as { data?: { message?: string } }).data
      if (data?.message) return data.message
    }
    return 'The operation could not be completed.'
  }

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Project members</h1>
          <p className="mt-1 text-sm text-slate-500">Manage project-specific assignments</p>
        </div>
        {projectLoading && <div className="mb-4 rounded-xl bg-white p-4 text-sm text-slate-500">Checking project access...</div>}
        {projectError && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Project could not be loaded or is not accessible in this workspace.</div>}
        {project?.status === 'ARCHIVED' && <div className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">This project is archived. Member assignments are read-only.</div>}
        {canManage && !projectLoading && !projectError && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={availableMembers.length === 0}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus size={18} />
            Assign member
          </button>
        )}
      </div>
      {(isLoading || projectLoading) && <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500">Loading members...</div>}
      {(isError || projectError) && <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">Members could not be loaded.</div>}
      {(updateState.isError || removeState.isError) && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage(updateState.isError ? updateState.error : removeState.error)}
        </div>
      )}
      {!isLoading && !isError && !projectLoading && !projectError && (
        <MemberList
          title="Project Members"
          description="Members assigned specifically to this project"
          members={projectMembers}
          canManage={canManage}
          busy={updateState.isLoading || removeState.isLoading}
          roleOptions={['ADMIN', 'MEMBER', 'CLIENT', 'AGENCY_OWNER', 'AGENCY_MEMBER']}
          onRoleChange={(member: Member, role) => {
            updateState.reset()
            void updateRole({
              workspaceId,
              projectId,
              userId: member.userId,
              role: role as 'ADMIN' | 'MEMBER' | 'CLIENT' | 'AGENCY_OWNER' | 'AGENCY_MEMBER',
            })
          }}
          onRemove={(member) => {
            if (window.confirm(`Remove ${member.fullName} from this project?`)) {
              removeState.reset()
              void removeMember({ workspaceId, projectId, userId: member.userId })
            }
          }}
        />
      )}
      {open && <MemberDialog
        open={open}
        title="Assign workspace member"
        submitLabel="Assign member"
        memberOptions={availableMembers}
        roleOptions={[
          { value: 'MEMBER', label: 'Member' },
          { value: 'ADMIN', label: 'Admin' },
          { value: 'CLIENT', label: 'Client' },
          { value: 'AGENCY_OWNER', label: 'Legacy Agency Owner' },
          { value: 'AGENCY_MEMBER', label: 'Legacy Agency Member' },
        ]}
        busy={assignState.isLoading}
        error={assignState.isError ? errorMessage(assignState.error) : undefined}
        onClose={() => setOpen(false)}
        onSubmit={(value) => {
          void assignMember({
            workspaceId,
            projectId,
            userId: value.userId ?? '',
            role: value.role as 'ADMIN' | 'MEMBER' | 'CLIENT' | 'AGENCY_OWNER' | 'AGENCY_MEMBER',
          }).unwrap().then(() => setOpen(false)).catch(() => undefined)
        }}
      />}
    </div>
  )
}

export default ProjectMembersPage
