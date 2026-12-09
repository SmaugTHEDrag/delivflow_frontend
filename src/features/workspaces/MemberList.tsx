import { MoreVertical } from 'lucide-react'
import { PROJECT_ROLE_LABELS, WORKSPACE_ROLE_LABELS, type Member } from './workspaceTypes'

interface MemberListProps {
  title: string
  description: string
  members: Member[]
  canManage: boolean
  busy?: boolean
  roleScope: 'workspace' | 'project'
  onRoleChange: (member: Member, role: string) => void
  onRemove: (member: Member) => void
  roleOptions: { value: string; label: string }[]
}

function roleLabel(role: string, scope: MemberListProps['roleScope']) {
  const labels: Partial<Record<string, string>> = scope === 'project'
    ? PROJECT_ROLE_LABELS
    : WORKSPACE_ROLE_LABELS
  return labels[role] ?? role
}

function MemberList({
  title,
  description,
  members,
  canManage,
  busy = false,
  roleScope,
  onRoleChange,
  onRemove,
  roleOptions,
}: MemberListProps) {
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </span>
      </div>
      {members.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
          No members assigned yet.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((member) => (
            <article
              key={member.userId}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-3"
            >
              {member.avatarUrl ? (
                <img
                  src={member.avatarUrl}
                  alt=""
                  className="h-11 w-11 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                  {member.fullName?.charAt(0)?.toUpperCase() ?? '?'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{member.fullName}</p>
                <p className="truncate text-xs text-slate-500">{member.email}</p>
                <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                  {roleLabel(member.role, roleScope)}
                </span>
              </div>
              {canManage && (
                <div className="relative">
                  <details>
                    <summary className="list-none cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-200">
                      <MoreVertical size={17} />
                    </summary>
                    <div className="absolute right-0 z-10 mt-1 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                      {member.role !== 'OWNER' && roleOptions
                        .filter((option) => option.value !== member.role)
                        .map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => onRoleChange(member, option.value)}
                          disabled={busy}
                          className="block w-full rounded-md px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          Set as {option.label}
                        </button>
                      ))}
                      {member.role !== 'OWNER' && (
                        <button
                          type="button"
                          onClick={() => onRemove(member)}
                          disabled={busy}
                          className="block w-full rounded-md px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </details>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default MemberList
