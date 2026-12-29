import { Route, Routes } from 'react-router-dom'
import LandingPage from '@/pages/landing/LandingPage'
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import GoogleLoginCallbackPage from '@/pages/auth/GoogleLoginCallbackPage'
import ClerkSsoCallbackPage from '@/pages/auth/ClerkSsoCallbackPage'
import AcceptInvitationPage from '@/pages/invitations/AcceptInvitationPage'
import NotFoundPage from '@/pages/NotFoundPage'
import DashboardShell from '@/components/DashboardShell'
import WorkspaceMembersPage from '@/features/workspaces/WorkspaceMembersPage'
import ProjectMembersPage from '@/features/workspaces/ProjectMembersPage'
import DashboardPage from '@/features/workspaces/DashboardPage'
import WorkspaceOverviewPage from '@/features/workspaces/WorkspaceOverviewPage'
import WorkspaceSettingsPage from '@/features/workspaces/WorkspaceSettingsPage'
import ProjectDetailsPage from '@/features/workspaces/ProjectDetailsPage'
import ProjectOverviewPage from '@/features/workspaces/ProjectOverviewPage'
import WorkspaceProjectsPage from '@/features/workspaces/WorkspaceProjectsPage'
import ProjectTemplatesPage from '@/features/workspaces/ProjectTemplatesPage'
import ProjectTemplateDetailsPage from '@/features/workspaces/ProjectTemplateDetailsPage'
import MyProfilePage from '@/pages/profile/MyProfilePage'
import NotificationPreferencesPage from '@/pages/profile/NotificationPreferencesPage'
import ProjectDeliverablesPage from '@/features/workspaces/ProjectDeliverablesPage'
import ProjectActivityPage from '@/features/workspaces/ProjectActivityPage'
import ProjectDeliverableDetailPage from '@/features/workspaces/ProjectDeliverableDetailPage'
import InvoicesPage from '@/features/workspaces/InvoicesPage'
import InvoiceDetailsPage from '@/features/workspaces/InvoiceDetailsPage'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuthBootstrap } from '@/features/auth/authBootstrapContext'
import { IS_CLERK_AUTH } from '@/features/auth/authConfig'
import { signOutClerk } from '@/features/auth/clerkTokenBridge'
import { setUnauthenticated } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'

function ProtectedRoute() {
  const status = useAppSelector((state) => state.auth.status)
  const dispatch = useAppDispatch()
  const location = useLocation()
  const navigate = useNavigate()
  const { retrySession, isRestoring } = useAuthBootstrap()

  const handleSwitchAccount = async () => {
    dispatch(setUnauthenticated())
    dispatch(baseApi.util.resetApiState())
    try {
      await signOutClerk({ redirectUrl: '/login' })
    } catch {
      navigate('/login', { replace: true })
    }
  }
  if (status === 'initializing') {
    return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading...</main>
  }
  if (status === 'recoverable-error') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-sm text-slate-600">
          DelivFlow could not verify your session. Your sign-in has not been cleared.
        </p>
        <button
          type="button"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          disabled={isRestoring}
          onClick={retrySession}
        >
          {isRestoring ? 'Checking session...' : 'Try again'}
        </button>
        {IS_CLERK_AUTH ? (
          <button
            type="button"
            className="text-sm font-medium text-blue-700 hover:underline"
            onClick={() => void handleSwitchAccount()}
          >
            Sign in with another account
          </button>
        ) : (
          <Link className="text-sm font-medium text-blue-700 hover:underline" to="/login">
            Sign in with another account
          </Link>
        )}
      </main>
    )
  }
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <DashboardShell />
}

function PublicHomeRoute() {
  const status = useAppSelector((state) => state.auth.status)
  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />
  }
  return <LandingPage />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicHomeRoute />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login/sso-callback" element={<ClerkSsoCallbackPage />} />
      <Route path="/login/*" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/register/*" element={<RegisterPage />} />
      <Route path="/auth/google/callback" element={<GoogleLoginCallbackPage />} />
      <Route path="/invitations/accept/:token" element={<AcceptInvitationPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/:workspaceId" element={<DashboardPage />} />
        <Route path="/profile" element={<MyProfilePage />} />
        <Route path="/notification-preferences" element={<NotificationPreferencesPage />} />
        <Route path="/workspaces/:workspaceId" element={<DashboardPage />} />
        <Route path="/workspaces/:workspaceId/overview" element={<WorkspaceOverviewPage />} />
        <Route path="/workspaces/:workspaceId/projects" element={<WorkspaceProjectsPage />} />
        <Route path="/workspaces/:workspaceId/project-templates" element={<ProjectTemplatesPage />} />
        <Route path="/workspaces/:workspaceId/project-templates/:templateId" element={<ProjectTemplateDetailsPage />} />
        <Route path="/workspaces/:workspaceId/members" element={<WorkspaceMembersPage />} />
        <Route path="/workspaces/:workspaceId/settings" element={<WorkspaceSettingsPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId" element={<ProjectDetailsPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/overview" element={<ProjectOverviewPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/members" element={<ProjectMembersPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/deliverables" element={<ProjectDeliverablesPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/deliverables/:deliverableId" element={<ProjectDeliverableDetailPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/invoices" element={<InvoicesPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/invoices/:invoiceId" element={<InvoiceDetailsPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/activity" element={<ProjectActivityPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default AppRoutes
