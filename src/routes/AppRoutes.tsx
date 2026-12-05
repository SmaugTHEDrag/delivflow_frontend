import { Route, Routes } from 'react-router-dom'
import LandingPage from '@/pages/landing/LandingPage'
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import GoogleLoginCallbackPage from '@/pages/auth/GoogleLoginCallbackPage'
import NotFoundPage from '@/pages/NotFoundPage'
import DashboardShell from '@/components/DashboardShell'
import WorkspaceMembersPage from '@/features/workspaces/WorkspaceMembersPage'
import ProjectMembersPage from '@/features/workspaces/ProjectMembersPage'
import DashboardPage from '@/features/workspaces/DashboardPage'
import WorkspaceOverviewPage from '@/features/workspaces/WorkspaceOverviewPage'
import WorkspaceSettingsPage from '@/features/workspaces/WorkspaceSettingsPage'
import ProjectDetailsPage from '@/features/workspaces/ProjectDetailsPage'
import ProjectOverviewPage from '@/features/workspaces/ProjectOverviewPage'
import { useAppSelector } from '@/app/hooks'
import { Navigate, useLocation } from 'react-router-dom'

function ProtectedRoute() {
  const status = useAppSelector((state) => state.auth.status)
  const location = useLocation()
  if (status === 'initializing') {
    return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading...</main>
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
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/auth/google/callback" element={<GoogleLoginCallbackPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/workspaces/:workspaceId" element={<WorkspaceOverviewPage />} />
        <Route path="/workspaces/:workspaceId/projects" element={<WorkspaceOverviewPage />} />
        <Route path="/workspaces/:workspaceId/members" element={<WorkspaceMembersPage />} />
        <Route path="/workspaces/:workspaceId/settings" element={<WorkspaceSettingsPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId" element={<ProjectDetailsPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/overview" element={<ProjectOverviewPage />} />
        <Route path="/workspaces/:workspaceId/projects/:projectId/members" element={<ProjectMembersPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default AppRoutes
