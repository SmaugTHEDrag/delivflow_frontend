import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Mail, Pencil, UserRound } from 'lucide-react'
import {
  useGetCurrentUserQuery,
  useUpdateMyProfileMutation,
} from '@/features/auth/authApi'

function getInitials(firstName: string | null, lastName: string | null, username: string | null) {
  const names = [firstName, lastName].filter((value): value is string => Boolean(value?.trim()))
  if (names.length) {
    return names.map((value) => value.trim()[0]?.toUpperCase()).join('')
  }
  return username?.trim()[0]?.toUpperCase() || '?'
}

export default function MyProfilePage() {
  const { data: profile, isLoading, isError, refetch } = useGetCurrentUserQuery()
  const [updateProfile, { isLoading: isSaving }] = useUpdateMyProfileMutation()
  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const cancelEditing = () => {
    setFirstName(profile?.firstName ?? '')
    setLastName(profile?.lastName ?? '')
    setAvatarUrl(profile?.avatarUrl ?? '')
    setFeedback(null)
    setEditing(false)
  }

  const saveChanges = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFeedback(null)
    if (!firstName.trim() || !lastName.trim()) {
      setFeedback({ type: 'error', text: 'First name and last name are required.' })
      return
    }
    try {
      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        avatarUrl: avatarUrl.trim() || null,
      }).unwrap()
      await refetch()
      setEditing(false)
      setFeedback({ type: 'success', text: 'Profile updated successfully.' })
    } catch {
      setFeedback({ type: 'error', text: 'Could not update your profile. Please try again.' })
    }
  }

  const fullName = [profile?.firstName, profile?.lastName]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(' ') || profile?.username || 'Your profile'

  if (isLoading) {
    return <main className="px-5 py-7 md:px-8"><p className="text-sm text-slate-500">Loading profile...</p></main>
  }

  if (isError || !profile) {
    return (
      <main className="px-5 py-7 md:px-8">
        <p className="text-sm text-red-600">Could not load your profile.</p>
        <button type="button" onClick={() => void refetch()} className="mt-3 text-sm font-semibold text-blue-600">Try again</button>
      </main>
    )
  }

  return (
    <main className="px-5 py-7 md:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-blue-600">
        <Link to="/dashboard" className="hover:underline">Home</Link>
        <span className="px-2 text-slate-400" aria-hidden="true">/</span>
        <span className="text-slate-700">My Profile</span>
      </nav>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">My Profile</h1>
      <p className="mt-1 text-sm text-slate-500">Manage your personal information and profile details.</p>

      <section className="mt-7 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        <div className="flex items-center gap-5 px-6 py-6 md:px-8">
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-3xl font-bold text-slate-700">
              {getInitials(profile.firstName, profile.lastName, profile.username)}
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold text-slate-900">{fullName}</h2>
            <p className="mt-1 text-sm text-slate-500">Personal profile</p>
          </div>
        </div>

        {feedback && (
          <div className={`mx-6 mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm md:mx-8 ${
            feedback.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
          }`} role={feedback.type === 'error' ? 'alert' : 'status'}>
            {feedback.type === 'success' && <CheckCircle2 size={16} />}
            {feedback.text}
          </div>
        )}

        {editing ? (
          <form onSubmit={saveChanges} className="border-t border-slate-100 px-6 py-6 md:px-8">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                First name
                <input
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  required
                  maxLength={160}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Last name
                <input
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  required
                  maxLength={160}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Avatar URL
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  maxLength={500}
                  placeholder="https://example.com/avatar.png"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={cancelEditing} disabled={isSaving} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-60">
                Cancel
              </button>
              <button type="submit" disabled={isSaving} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : (
          <div className="border-t border-slate-100 px-6 py-6 md:px-8">
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              <ProfileField icon={<UserRound size={17} />} label="First name" value={profile.firstName || '—'} />
              <ProfileField icon={<UserRound size={17} />} label="Last name" value={profile.lastName || '—'} />
              <ProfileField icon={<Mail size={17} />} label="Email address" value={profile.email || '—'} />
              <ProfileField icon={<UserRound size={17} />} label="Username" value={profile.username || '—'} />
            </dl>
            <div className="mt-8 flex justify-end">
              <button type="button" onClick={() => {
                setFirstName(profile.firstName ?? '')
                setLastName(profile.lastName ?? '')
                setAvatarUrl(profile.avatarUrl ?? '')
                setFeedback(null)
                setEditing(true)
              }} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
                <Pencil size={16} />
                Edit Profile
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}

function ProfileField({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-4">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">{icon}</span>
      <div>
        <dt className="text-sm text-slate-500">{label}</dt>
        <dd className="mt-1 text-sm font-semibold text-slate-900">{value}</dd>
      </div>
    </div>
  )
}
