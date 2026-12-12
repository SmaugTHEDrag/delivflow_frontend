import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import MemberDialog from './MemberDialog'
import MemberList from './MemberList'
import {
  WORKSPACE_ROLE_OPTIONS,
  type Member,
  type WorkspaceRole,
} from './workspaceTypes'
import {
  useAddWorkspaceMemberMutation,
  useGetWorkspaceQuery,
  useListWorkspaceMembersQuery,
  useRemoveWorkspaceMemberMutation,
  useUpdateWorkspaceMemberRoleMutation,
} from './workspaceApi'

function WorkspaceMembersPage() {
  const { workspaceId = '' } = useParams()
  const [open, setOpen] = useState(false)
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: members = [], isLoading, isError } = useListWorkspaceMembersQuery(workspaceId)
  const [addMember, addState] = useAddWorkspaceMemberMutation()
  const [updateRole, updateState] = useUpdateWorkspaceMemberRoleMutation()
  const [removeMember, removeState] = useRemoveWorkspaceMemberMutation()

  const canManage = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'

  const errorMessage = (error: unknown) => {
    if (typeof error === 'object' && error && 'data' in error) {
      const data = (error as { data?: { message?: string } }).data
      if (data?.message) return data.message
    }
    return 'The operation could not be completed.'
  }

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-8 md:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Workspace members</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isLoading ? 'Loading workspace access...' : `${members.length} ${members.length === 1 ? 'person' : 'people'} with workspace access`}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus size={18} />
            Add member
          </button>
        )}
      </div>
      {isLoading && <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500">Loading members...</div>}
      {isError && <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">Members could not be loaded.</div>}
      {(updateState.isError || removeState.isError) && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage(updateState.isError ? updateState.error : removeState.error)}
        </div>
      )}
      {!isLoading && !isError && (
        <MemberList
          title="Workspace Members"
          description="Members who have access to this workspace and its projects"
          members={members}
          canManage={canManage}
          busy={updateState.isLoading || removeState.isLoading}
          roleScope="workspace"
          roleOptions={WORKSPACE_ROLE_OPTIONS}
          onRoleChange={(member: Member, role) => {
            if (member.role !== 'OWNER') {
              updateState.reset()
              void updateRole({
                workspaceId,
                userId: member.userId,
                role: role as WorkspaceRole,
              })
            }
          }}
          onRemove={(member) => {
            if (member.role !== 'OWNER' && window.confirm(`Remove ${member.fullName} from this workspace?`)) {
              removeState.reset()
              void removeMember({ workspaceId, userId: member.userId })
            }
          }}
        />
      )}
      {open && <MemberDialog
        open={open}
        title="Add workspace member"
        submitLabel="Add member"
        roleOptions={WORKSPACE_ROLE_OPTIONS}
        busy={addState.isLoading}
        error={addState.isError ? errorMessage(addState.error) : undefined}
        onClose={() => setOpen(false)}
        onSubmit={(value) => {
          void addMember({
            workspaceId,
            email: value.email ?? '',
            role: value.role as WorkspaceRole,
          }).unwrap().then(() => setOpen(false)).catch(() => undefined)
        }}
      />}
    </div>
  )
}

export default WorkspaceMembersPage
