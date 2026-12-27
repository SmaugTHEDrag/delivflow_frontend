import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { useGetCurrentUserQuery, useLogoutMutation } from '@/features/auth/authApi'
import { IS_CLERK_AUTH } from '@/features/auth/authConfig'
import { getClerkToken, signOutClerk } from '@/features/auth/clerkTokenBridge'
import { setUnauthenticated } from '@/features/auth/authSlice'
import {
  useAcceptWorkspaceInvitationMutation,
  useDeclineWorkspaceInvitationMutation,
} from '@/features/workspaces/workspaceApi'
import { baseApi } from '@/services/api/baseApi'

type InvitationErrorKind =
  | 'email-mismatch'
  | 'unverified-email'
  | 'expired-or-handled'
  | 'not-found'
  | 'generic'

interface InvitationErrorState {
  kind: InvitationErrorKind
  message: string
}

function extractApiError(error: unknown): { status?: number; message?: string } {
  if (typeof error !== 'object' || error === null) return {}
  const record = error as { status?: unknown; data?: unknown }
  const status = typeof record.status === 'number' ? record.status : undefined
  const data = record.data
  const message =
    typeof data === 'object' &&
    data !== null &&
    'message' in data &&
    typeof (data as { message?: unknown }).message === 'string'
      ? (data as { message: string }).message
      : undefined
  return { status, message }
}

function classifyInvitationError(error: unknown): InvitationErrorState {
  const { status, message } = extractApiError(error)
  const normalized = (message ?? '').toLowerCase()

  if (status === 403) {
    if (normalized.includes('different user')) {
      return {
        kind: 'email-mismatch',
        message: 'This invitation was sent to a different email address than the account you are signed in with.',
      }
    }
    if (normalized.includes('verified') || normalized.includes('active')) {
      return {
        kind: 'unverified-email',
        message: 'Your email address must be verified before you can accept this workspace invitation.',
      }
    }
    return {
      kind: 'email-mismatch',
      message: message || 'You do not have permission to respond to this invitation with your current account.',
    }
  }
  if (status === 404) {
    return {
      kind: 'not-found',
      message: 'This invitation link is invalid or could not be found.',
    }
  }
  if (status === 409) {
    return {
      kind: 'expired-or-handled',
      message: message || 'This invitation has expired, been cancelled, or was already responded to.',
    }
  }
  return {
    kind: 'generic',
    message: message || 'We could not process this invitation right now. Please try again.',
  }
}

function AcceptInvitationPage() {
  const { token = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const authStatus = useAppSelector((state) => state.auth.status)
  const { currentData: currentUser } = useGetCurrentUserQuery(undefined, {
    skip: authStatus !== 'authenticated',
  })
  const [acceptInvitation, { isLoading: isAccepting }] = useAcceptWorkspaceInvitationMutation()
  const [declineInvitation, { isLoading: isDeclining }] = useDeclineWorkspaceInvitationMutation()
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation()
  const [errorState, setErrorState] = useState<InvitationErrorState | null>(null)
  const [declined, setDeclined] = useState(false)
  const [isRefreshingToken, setIsRefreshingToken] = useState(false)

  const returnUrl = `/invitations/accept/${encodeURIComponent(token)}`

  if (authStatus === 'initializing') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F8FC] text-sm text-slate-500">
        Loading...
      </main>
    )
  }

  if (authStatus === 'unauthenticated') {
    return (
      <Navigate
        to={`/login?returnUrl=${encodeURIComponent(location.pathname)}`}
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  const handleAccept = async () => {
    if (!token) return
    setErrorState(null)
    try {
      await acceptInvitation(token).unwrap()
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setErrorState(classifyInvitationError(error))
    }
  }

  const handleDecline = async () => {
    if (!token) return
    setErrorState(null)
    try {
      await declineInvitation(token).unwrap()
      setDeclined(true)
    } catch (error) {
      setErrorState(classifyInvitationError(error))
    }
  }

  const handleSwitchAccount = async () => {
    const loginTarget = `/login?returnUrl=${encodeURIComponent(returnUrl)}`
    if (IS_CLERK_AUTH) {
      dispatch(setUnauthenticated())
      dispatch(baseApi.util.resetApiState())
      await signOutClerk({ redirectUrl: loginTarget })
      return
    }
    try {
      await logout().unwrap()
    } finally {
      navigate(loginTarget, { replace: true })
    }
  }

  const handleRefreshAndRetry = async () => {
    setIsRefreshingToken(true)
    try {
      if (IS_CLERK_AUTH) {
        await getClerkToken({ skipCache: true })
      }
      await handleAccept()
    } finally {
      setIsRefreshingToken(false)
    }
  }

  const busy = isAccepting || isDeclining || isLoggingOut || isRefreshingToken

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
          Workspace Invitation
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-950">
          {declined ? 'Invitation declined' : 'Join workspace on DelivFlow'}
        </h1>

        {currentUser?.email && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
            Signed in as <span className="font-semibold text-slate-950">{currentUser.email}</span>
          </p>
        )}

        {declined ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-slate-600">
              You have declined this workspace invitation.
            </p>
            <Link
              to="/dashboard"
              className="inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Go to dashboard
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Accept this invitation to join the workspace with your current account, or decline if you do not expect it.
            </p>

            {errorState && (
              <div
                role="alert"
                className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
              >
                <p className="font-medium">{errorState.message}</p>

                {errorState.kind === 'email-mismatch' && (
                  <div className="space-y-2">
                    <p className="text-xs text-amber-800">
                      Sign out and sign back in with the exact email address that received this invitation email.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSwitchAccount()}
                      className="rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-60"
                    >
                      Sign out and switch account
                    </button>
                  </div>
                )}

                {errorState.kind === 'unverified-email' && (
                  <div className="space-y-2">
                    <p className="text-xs text-amber-800">
                      Complete email verification in your Clerk account, then refresh your session below.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRefreshAndRetry()}
                      className="rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-60"
                    >
                      {isRefreshingToken ? 'Refreshing session...' : 'I verified my email — retry'}
                    </button>
                  </div>
                )}

                {(errorState.kind === 'expired-or-handled' || errorState.kind === 'not-found') && (
                  <Link
                    to="/dashboard"
                    className="inline-block text-xs font-semibold text-amber-900 underline"
                  >
                    Return to dashboard
                  </Link>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={busy || !token}
                onClick={() => void handleAccept()}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isAccepting ? 'Accepting...' : 'Accept invitation'}
              </button>
              <button
                type="button"
                disabled={busy || !token}
                onClick={() => void handleDecline()}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeclining ? 'Declining...' : 'Decline'}
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  )
}

export default AcceptInvitationPage
