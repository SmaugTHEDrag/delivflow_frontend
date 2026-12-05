export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER'
export type ProjectRole =
  | 'ADMIN'
  | 'MEMBER'
  | 'CLIENT'
  | 'AGENCY_OWNER'
  | 'AGENCY_MEMBER'

export interface Workspace {
  id: string
  name: string
  slug: string
  ownerUserId: string
  currentUserRole: 'OWNER' | 'ADMIN' | 'MEMBER'
  createdAt: string
  updatedAt: string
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
