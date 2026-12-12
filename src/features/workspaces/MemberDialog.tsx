import { useState } from 'react'
import { X } from 'lucide-react'

interface MemberDialogProps {
  open: boolean
  title: string
  submitLabel: string
  roleOptions: { value: string; label: string }[]
  memberOptions?: { value: string; label: string }[]
  busy?: boolean
  error?: string
  onClose: () => void
  onSubmit: (value: { email?: string; userId?: string; role: string }) => void
}

function MemberDialog({
  open,
  title,
  submitLabel,
  roleOptions,
  memberOptions,
  busy,
  error,
  onClose,
  onSubmit,
}: MemberDialogProps) {
  const [email, setEmail] = useState('')
  const [userId, setUserId] = useState(memberOptions?.[0]?.value ?? '')
  const [role, setRole] = useState(roleOptions[0]?.value ?? '')

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/30 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit(memberOptions ? { userId, role } : { email: email.trim(), role })
          }}
        >
          {memberOptions ? (
            <label className="block text-sm font-medium text-slate-700">
              Workspace member
              <select
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {memberOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block text-sm font-medium text-slate-700">
              Email address
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="name@example.com"
              />
            </label>
          )}
          <label className="block text-sm font-medium text-slate-700">
            Role
            <select
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || (memberOptions ? !userId : !email)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? 'Saving...' : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default MemberDialog
