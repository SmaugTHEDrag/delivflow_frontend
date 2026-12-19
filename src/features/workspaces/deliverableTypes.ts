export type DeliverableStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'ARCHIVED'

export type DeliverableVersionStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'WITHDRAWN'

export interface Approval {
  id: string
  decidedByUserId: string
  decision: 'APPROVE' | 'REQUEST_CHANGES'
  reason: string | null
  decidedAt: string
}

export interface DeliverableVersion {
  id: string
  versionNo: number
  description: string
  resourceUrl: string | null
  status: DeliverableVersionStatus
  submittedByUserId: string | null
  submittedAt: string | null
  createdByUserId: string
  createdAt: string
  approval: Approval | null
}

export interface Deliverable {
  id: string
  projectId: string
  title: string
  description: string | null
  status: DeliverableStatus
  createdByUserId: string
  createdAt: string
  updatedAt: string
  versions: DeliverableVersion[]
}

export interface Comment {
  id: string
  versionId: string
  userId: string
  userName: string
  parentCommentId: string | null
  content: string
  createdAt: string
  updatedAt: string
}

export interface Activity {
  id: string
  userId: string | null
  userName: string | null
  userAvatarUrl: string | null
  action: string
  entityType: string
  entityId: string | null
  metadata: string
  createdAt: string
}

export interface Notification {
  id: string
  type: string
  title: string
  body: string | null
  referenceType: string | null
  referenceId: string | null
  workspaceId: string | null
  projectId: string | null
  unread: boolean
  createdAt: string
  readAt: string | null
}

export interface WorkspaceDeliverableInsights {
  totalDeliverables: number
  draftDeliverables: number
  inReviewDeliverables: number
  changesRequestedDeliverables: number
  approvedDeliverables: number
  archivedDeliverables: number
  pendingClientReviews: number
}

export interface NotificationPreferences {
  projectActivity: boolean
  deliverableUpdates: boolean
  clientReviews: boolean
  invoiceUpdates: boolean
  workspaceActivity: boolean
}
