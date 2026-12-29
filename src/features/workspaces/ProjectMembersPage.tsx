import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import MemberDialog from './MemberDialog'
import MemberList from './MemberList'
import {
  PROJECT_ROLE_OPTIONS,
  type Member,
  type ProjectRole,
} from './workspaceTypes'
import {
  useAssignProjectMemberMutation,
  useGetWorkspaceQuery,
  useGetProjectQuery,
  useListProjectMembersQuery,
  useListWorkspaceMembersQuery,
  useRemoveProjectMemberMutation,
  useUpdateProjectMemberRoleMutation,
} from './workspaceApi'
import { PageFrame, PageHeader } from '@/components/AuthenticatedPage'
import ConfirmDialog from '@/components/ConfirmDialog'
import { getApiErrorMessage } from '@/utils/apiError'

function ProjectMembersPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const [open, setOpen] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState<Member | null>(null)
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

  const errorMessage = (error: unknown) => getApiErrorMessage(error, 'The operation could not be completed.')

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Project"
        title="Members"
        description={isLoading ? 'Loading project access...' : `${projectMembers.length} ${projectMembers.length === 1 ? 'person' : 'people'} assigned to this project`}
        actions={canManage && !projectLoading && !projectError ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={availableMembers.length === 0}
            className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus size={18} />
            Assign member
          </button>
        ) : undefined}
      />
      {projectLoading && <div className="mb-4 rounded-xl bg-white p-4 text-sm text-slate-500">Checking project access...</div>}
      {projectError && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Project could not be loaded or is not accessible in this workspace.</div>}
      {project?.status === 'ARCHIVED' && <div className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">This project is archived. Member assignments are read-only.</div>}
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
          roleScope="project"
          roleOptions={PROJECT_ROLE_OPTIONS}
          onRoleChange={(member: Member, role) => {
            updateState.reset()
            void updateRole({
              workspaceId,
              projectId,
              userId: member.userId,
              role: role as ProjectRole,
            })
          }}
          onRemove={(member) => setMemberToRemove(member)}
        />
      )}
      {open && <MemberDialog
        open={open}
        title="Assign workspace member"
        submitLabel="Assign member"
        memberOptions={availableMembers}
        roleOptions={PROJECT_ROLE_OPTIONS}
        busy={assignState.isLoading}
        error={assignState.isError ? errorMessage(assignState.error) : undefined}
        onClose={() => setOpen(false)}
        onSubmit={(value) => {
          void assignMember({
            workspaceId,
            projectId,
            userId: value.userId ?? '',
            role: value.role as ProjectRole,
          }).unwrap().then(() => setOpen(false)).catch(() => undefined)
        }}
      />}
      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove project member"
        description={memberToRemove ? `Remove ${memberToRemove.fullName} from this project?` : ''}
        confirmLabel="Remove member"
        tone="danger"
        busy={removeState.isLoading}
        onCancel={() => setMemberToRemove(null)}
        onConfirm={() => {
          if (!memberToRemove) return
          const target = memberToRemove
          removeState.reset()
          void removeMember({ workspaceId, projectId, userId: target.userId }).unwrap()
            .then(() => setMemberToRemove(null))
            .catch(() => setMemberToRemove(null))
        }}
      />
    </PageFrame>
  )
}

export default ProjectMembersPage
