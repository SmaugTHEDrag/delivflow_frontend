import { baseApi } from '@/services/api/baseApi'
import type {
  Activity,
  Comment,
  Deliverable,
  Notification,
  NotificationPreferences,
  WorkspaceDeliverableInsights,
} from './deliverableTypes'

function paginationQuery(page = 0, size = 50): string {
  const safePage = Math.max(0, Math.trunc(page))
  const safeSize = Math.min(100, Math.max(1, Math.trunc(size)))
  return `page=${safePage}&size=${safeSize}`
}

export const deliverableApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getWorkspaceDeliverableInsights: build.query<WorkspaceDeliverableInsights, string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}/deliverable-insights`,
      providesTags: (_result, _error, workspaceId) =>
        [{ type: 'Deliverable', id: `WORKSPACE_${workspaceId}` }],
    }),
    listWorkspaceActivity: build.query<Activity[], string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}/activity`,
      providesTags: (_result, _error, workspaceId) =>
        [{ type: 'Activity', id: `WORKSPACE_${workspaceId}` }],
    }),
    listDeliverables: build.query<
      Deliverable[],
      { workspaceId: string; projectId: string; page?: number; size?: number }
    >({
      query: ({ workspaceId, projectId, page = 0, size = 50 }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables?${paginationQuery(page, size)}`,
      providesTags: (_result, _error, { projectId }) =>
        [{ type: 'Deliverable', id: projectId }],
    }),
    getDeliverable: build.query<
      Deliverable,
      { workspaceId: string; projectId: string; deliverableId: string }
    >({
      query: ({ workspaceId, projectId, deliverableId }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverableId}`,
      providesTags: (_result, _error, { deliverableId }) =>
        [{ type: 'Deliverable', id: deliverableId }],
    }),
    createDeliverable: build.mutation<
      Deliverable,
      {
        workspaceId: string
        projectId: string
        title: string
        description: string
        resourceUrl?: string
      }
    >({
      query: ({ workspaceId, projectId, title, description, resourceUrl }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables`,
        method: 'POST',
        body: { title, description, resourceUrl: resourceUrl || null },
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId }) =>
        [
          { type: 'Deliverable', id: projectId },
          { type: 'Deliverable', id: `WORKSPACE_${workspaceId}` },
          { type: 'Activity', id: projectId },
          { type: 'Activity', id: `WORKSPACE_${workspaceId}` },
          { type: 'Notification', id: 'LIST' },
        ],
    }),
    submitDeliverable: build.mutation<
      Deliverable,
      { workspaceId: string; projectId: string; deliverableId: string }
    >({
      query: ({ workspaceId, projectId, deliverableId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverableId}/submit`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { projectId, deliverableId }) =>
        [
          { type: 'Deliverable', id: projectId },
          { type: 'Deliverable', id: deliverableId },
          { type: 'Activity', id: projectId },
          { type: 'Notification', id: 'LIST' },
        ],
    }),
    updateDeliverable: build.mutation<
      Deliverable,
      {
        workspaceId: string
        projectId: string
        deliverableId: string
        title: string
        description: string
        resourceUrl?: string
      }
    >({
      query: ({ workspaceId, projectId, deliverableId, title, description, resourceUrl }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverableId}`,
        method: 'PATCH',
        body: { title, description, resourceUrl: resourceUrl || null },
      }),
      invalidatesTags: (_result, _error, { projectId, deliverableId }) =>
        [
          { type: 'Deliverable', id: projectId },
          { type: 'Deliverable', id: deliverableId },
          { type: 'Activity', id: projectId },
        ],
    }),
    listComments: build.query<
      Comment[],
      { workspaceId: string; projectId: string; deliverableId: string; versionId: string }
    >({
      query: ({ workspaceId, projectId, deliverableId, versionId }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverableId}/versions/${versionId}/comments`,
      providesTags: (_result, _error, { versionId }) =>
        [{ type: 'Comment', id: versionId }],
    }),
    createComment: build.mutation<
      Comment,
      {
        workspaceId: string
        projectId: string
        deliverableId: string
        versionId: string
        content: string
        parentCommentId?: string
      }
    >({
      query: ({ workspaceId, projectId, deliverableId, versionId, content, parentCommentId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverableId}/versions/${versionId}/comments`,
        method: 'POST',
        body: { content, parentCommentId: parentCommentId ?? null },
      }),
      invalidatesTags: (_result, _error, { versionId, projectId }) =>
        [
          { type: 'Comment', id: versionId },
          { type: 'Activity', id: projectId },
        ],
    }),
    decideDeliverable: build.mutation<
      Deliverable,
      {
        workspaceId: string
        projectId: string
        deliverableId: string
        versionId: string
        decision: 'APPROVE' | 'REQUEST_CHANGES'
        reason?: string
      }
    >({
      query: ({ workspaceId, projectId, deliverableId, versionId, decision, reason }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/deliverables/${deliverableId}/versions/${versionId}/decision`,
        method: 'POST',
        body: { decision, reason: reason ?? null },
      }),
      invalidatesTags: (_result, _error, { projectId, deliverableId }) =>
        [
          { type: 'Deliverable', id: projectId },
          { type: 'Deliverable', id: deliverableId },
          { type: 'Activity', id: projectId },
          { type: 'Notification', id: 'LIST' },
        ],
    }),
    listProjectActivity: build.query<
      Activity[],
      { workspaceId: string; projectId: string; page?: number; size?: number }
    >({
      query: ({ workspaceId, projectId, page = 0, size = 50 }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/activity?${paginationQuery(page, size)}`,
      providesTags: (_result, _error, { projectId }) =>
        [{ type: 'Activity', id: projectId }],
    }),
    getNotificationPreferences: build.query<NotificationPreferences, void>({
      query: () => '/api/notification-preferences',
      providesTags: [{ type: 'NotificationPreferences', id: 'MY' }],
    }),
    updateNotificationPreferences: build.mutation<
      NotificationPreferences,
      Partial<NotificationPreferences>
    >({
      query: (changes) => ({
        url: '/api/notification-preferences',
        method: 'PATCH',
        body: changes,
      }),
      invalidatesTags: [{ type: 'NotificationPreferences', id: 'MY' }, { type: 'Notification', id: 'LIST' }],
    }),
    listNotifications: build.query<Notification[], { page?: number; size?: number } | void>({
      query: (args) => `/api/notifications?${paginationQuery(args?.page, args?.size)}`,
      providesTags: [{ type: 'Notification', id: 'LIST' }],
    }),
    getUnreadNotifications: build.query<{ unreadCount: number }, void>({
      query: () => '/api/notifications/summary',
      providesTags: [{ type: 'Notification', id: 'SUMMARY' }],
    }),
    markNotificationRead: build.mutation<Notification, string>({
      query: (notificationId) => ({
        url: `/api/notifications/${notificationId}/read`,
        method: 'PATCH',
      }),
      invalidatesTags: [{ type: 'Notification', id: 'LIST' }, { type: 'Notification', id: 'SUMMARY' }],
    }),
    markAllNotificationsRead: build.mutation<void, void>({
      query: () => ({ url: '/api/notifications/read-all', method: 'POST' }),
      invalidatesTags: [{ type: 'Notification', id: 'LIST' }, { type: 'Notification', id: 'SUMMARY' }],
    }),
  }),
})

export const {
  useGetWorkspaceDeliverableInsightsQuery,
  useListWorkspaceActivityQuery,
  useListDeliverablesQuery,
  useGetDeliverableQuery,
  useCreateDeliverableMutation,
  useSubmitDeliverableMutation,
  useUpdateDeliverableMutation,
  useListCommentsQuery,
  useCreateCommentMutation,
  useDecideDeliverableMutation,
  useListProjectActivityQuery,
  useGetNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
  useListNotificationsQuery,
  useGetUnreadNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} = deliverableApi
