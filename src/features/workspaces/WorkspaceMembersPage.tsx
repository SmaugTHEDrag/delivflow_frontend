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
  useCancelWorkspaceInvitationMutation,
  useCreateWorkspaceInvitationMutation,
  useGetWorkspaceQuery,
  useListWorkspaceInvitationsQuery,
  useListWorkspaceMembersQuery,
  useRemoveWorkspaceMemberMutation,
  useUpdateWorkspaceMemberRoleMutation,
} from './workspaceApi'
import { PageFrame, PageHeader, Surface } from '@/components/AuthenticatedPage'
import ConfirmDialog from '@/components/ConfirmDialog'
import { getApiErrorMessage, isForbiddenError } from '@/utils/apiError'

function WorkspaceMembersPage() {
  const { workspaceId = '' } = useParams()
  const [open, setOpen] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState<Member | null>(null)
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: members = [], isLoading, isError } = useListWorkspaceMembersQuery(workspaceId)
  const [addMember, addState] = useAddWorkspaceMemberMutation()
  const [updateRole, updateState] = useUpdateWorkspaceMemberRoleMutation()
  const [removeMember, removeState] = useRemoveWorkspaceMemberMutation()
  const canManage = workspace?.currentUserRole === 'OWNER' || workspace?.currentUserRole === 'ADMIN'
  const {
    currentData: invitations = [],
    isLoading: invitationsLoading,
    isError: invitationsError,
    error: invitationsQueryError,
  } = useListWorkspaceInvitationsQuery(workspaceId, { skip: !workspaceId || !canManage })
  const [createInvitation, invitationState] = useCreateWorkspaceInvitationMutation()
  const [cancelInvitation, cancelState] = useCancelWorkspaceInvitationMutation()
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('MEMBER')
  const [invitationFeedback, setInvitationFeedback] = useState('')

  const errorMessage = (error: unknown) => getApiErrorMessage(error, 'The operation could not be completed.')

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Workspace"
        title="Members"
        description={isLoading ? 'Loading workspace access...' : `${members.length} ${members.length === 1 ? 'person' : 'people'} with workspace access`}
        actions={canManage ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus size={18} />
            Add member
          </button>
        ) : undefined}
      />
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
            if (member.role !== 'OWNER') {
              setMemberToRemove(member)
            }
          }}
        />
      )}
      {canManage && (
        <Surface className="mt-5 p-5 md:p-6">
          <h2 className="text-sm font-bold text-slate-950">Invitations</h2>
          <p className="mt-1 text-xs text-slate-500">Invite a user to join this workspace. No email is sent unless an email provider is configured.</p>
          <form
            className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_150px_auto]"
            onSubmit={(event) => {
              event.preventDefault()
              setInvitationFeedback('')
              void createInvitation({
                workspaceId,
                changes: { email: inviteEmail.trim(), role: inviteRole },
              }).unwrap()
                .then(() => {
                  setInviteEmail('')
                  setInvitationFeedback('Invitation created.')
                })
                .catch((error: unknown) => setInvitationFeedback(errorMessage(error)))
            }}
          >
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="name@company.com"
              aria-label="Invitee email"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <select
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value as WorkspaceRole)}
              aria-label="Invitation role"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none"
            >
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button type="submit" disabled={invitationState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              {invitationState.isLoading ? 'Creating...' : 'Create invitation'}
            </button>
          </form>
          {invitationFeedback && <p role="status" className="mt-3 text-sm text-slate-600">{invitationFeedback}</p>}
          <div className="mt-5 border-t border-slate-100 pt-4">
            {invitationsLoading && <p className="text-sm text-slate-500">Loading invitations...</p>}
            {invitationsError && (
              <p role="alert" className="text-sm text-red-700">
                {isForbiddenError(invitationsQueryError)
                  ? 'Only workspace owners and administrators can view pending invitations.'
                  : 'Invitations could not be loaded.'}
              </p>
            )}
            {!invitationsLoading && !invitationsError && invitations.length === 0 && (
              <p className="text-sm text-slate-500">No pending invitations.</p>
            )}
            <div className="space-y-2">
              {invitations.map((invitation) => (
                <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{invitation.email}</p>
                    <p className="mt-1 text-xs text-slate-500">{invitation.role} · Pending · Expires {new Date(invitation.expiresAt).toLocaleString()}</p>
                  </div>
                  <button
                    type="button"
                    disabled={cancelState.isLoading}
                    onClick={() => {
                      void cancelInvitation({ workspaceId, invitationId: invitation.id }).unwrap()
                        .then(() => setInvitationFeedback('Invitation cancelled.'))
                        .catch((error: unknown) => setInvitationFeedback(errorMessage(error)))
                    }}
                    className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Surface>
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
      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove workspace member"
        description={memberToRemove ? `Remove ${memberToRemove.fullName} from this workspace?` : ''}
        confirmLabel="Remove member"
        tone="danger"
        busy={removeState.isLoading}
        onCancel={() => setMemberToRemove(null)}
        onConfirm={() => {
          if (!memberToRemove) return
          const target = memberToRemove
          removeState.reset()
          void removeMember({ workspaceId, userId: target.userId }).unwrap()
            .then(() => setMemberToRemove(null))
            .catch(() => setMemberToRemove(null))
        }}
      />
    </PageFrame>
  )
}

export default WorkspaceMembersPage
