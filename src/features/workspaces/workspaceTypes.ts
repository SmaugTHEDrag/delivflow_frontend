export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER'
export type ProjectRole =
  | 'ADMIN'
  | 'MEMBER'
  | 'CLIENT'
  | 'AGENCY_OWNER'
  | 'AGENCY_MEMBER'

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  MEMBER: 'Member',
}

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  ADMIN: 'Project admin',
  MEMBER: 'Project member',
  CLIENT: 'Client (legacy)',
  AGENCY_OWNER: 'Agency owner (legacy)',
  AGENCY_MEMBER: 'Agency member (legacy)',
}

export const WORKSPACE_ROLE_OPTIONS = (['ADMIN', 'MEMBER'] as const).map((value) => ({
  value,
  label: WORKSPACE_ROLE_LABELS[value],
}))

export const PROJECT_ROLE_OPTIONS = (
  ['ADMIN', 'MEMBER', 'CLIENT', 'AGENCY_OWNER', 'AGENCY_MEMBER'] as const
).map((value) => ({
  value,
  label: PROJECT_ROLE_LABELS[value],
}))

export interface Workspace {
  id: string
  name: string
  slug: string
  ownerUserId: string
  currentUserRole: 'OWNER' | 'ADMIN' | 'MEMBER'
  createdAt: string
  updatedAt: string
}

export interface WorkspaceStatistics {
  totalProjects: number
  activeProjects: number
  completedProjects: number
  onHoldProjects: number
  archivedProjects: number
}

export interface Project {
  id: string
  workspaceId: string
  name: string
  description: string | null
  status: 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED'
  createdByUserId: string
  createdAt: string
  updatedAt: string
  totalSubmittedDeliverables: number
  approvedDeliverables: number
  inReviewDeliverables: number
  changesRequestedDeliverables: number
  progressPercentage: number
}

export interface ProjectTemplate {
  id: string
  workspaceId: string
  name: string
  description: string | null
  defaultProjectName: string
  defaultProjectDescription: string | null
  createdByUserId: string
  createdAt: string
  updatedAt: string
}

export interface CreateProjectTemplateRequest {
  name: string
  description: string | null
  defaultProjectName: string
  defaultProjectDescription: string | null
}

export interface UpdateProjectTemplateRequest {
  name?: string
  description?: string | null
  defaultProjectName?: string
  defaultProjectDescription?: string | null
}

export interface CreateProjectFromTemplateRequest {
  name?: string | null
  description?: string | null
}

export interface UpdateWorkspaceRequest {
  name?: string
  slug?: string
}

export interface UpdateProjectRequest {
  name?: string
  description?: string
}

export interface Member {
  userId: string
  fullName: string
  email: string
  role: WorkspaceRole | ProjectRole
  avatarUrl: string | null
  keycloakId: string
}

export interface WorkspaceInvitation {
  id: string
  email: string
  role: WorkspaceRole
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED'
  expiresAt: string
  createdAt: string
  invitationToken: string | null
}

export interface CreateWorkspaceInvitationRequest {
  email: string
  role: WorkspaceRole
}
