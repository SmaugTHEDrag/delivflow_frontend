import { baseApi } from '@/services/api/baseApi'
import type {
  Member,
  Project,
  ProjectTemplate,
  ProjectRole,
  Workspace,
  WorkspaceRole,
  WorkspaceStatistics,
  UpdateProjectRequest,
  CreateProjectTemplateRequest,
  CreateProjectFromTemplateRequest,
  UpdateProjectTemplateRequest,
  UpdateWorkspaceRequest,
  WorkspaceInvitation,
  CreateWorkspaceInvitationRequest,
} from './workspaceTypes'

export const workspaceApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listWorkspaces: build.query<Workspace[], void>({
      query: () => '/api/workspaces',
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Workspace' as const, id })),
              { type: 'Workspace' as const, id: 'LIST' },
            ]
          : [{ type: 'Workspace' as const, id: 'LIST' }],
    }),
    getWorkspace: build.query<Workspace, string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}`,
      providesTags: (_result, _error, workspaceId) =>
        [{ type: 'Workspace', id: workspaceId }],
    }),
    getWorkspaceStatistics: build.query<WorkspaceStatistics, string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}/statistics`,
      providesTags: (_result, _error, workspaceId) =>
        [{ type: 'Project', id: `WORKSPACE_${workspaceId}` }],
    }),
    updateWorkspace: build.mutation<
      Workspace,
      { workspaceId: string; changes: UpdateWorkspaceRequest }
    >({
      query: ({ workspaceId, changes }) => ({
        url: `/api/workspaces/${workspaceId}`,
        method: 'PATCH',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId }) => [
        { type: 'Workspace', id: workspaceId },
        { type: 'Workspace', id: 'LIST' },
      ],
    }),
    archiveWorkspace: build.mutation<void, string>({
      query: (workspaceId) => ({
        url: `/api/workspaces/${workspaceId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, workspaceId) => [
        { type: 'Workspace', id: workspaceId },
        { type: 'Workspace', id: 'LIST' },
        { type: 'Project', id: `WORKSPACE_${workspaceId}` },
        { type: 'WorkspaceMember', id: workspaceId },
        { type: 'ProjectMember', id: `WORKSPACE_${workspaceId}` },
      ],
    }),
    createWorkspace: build.mutation<
      Workspace,
      { name: string; slug: string | null }
    >({
      query: (body) => ({
        url: '/api/workspaces',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Workspace', id: 'LIST' }],
    }),
    listProjects: build.query<Project[], string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}/projects`,
      providesTags: (result, _error, workspaceId) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Project' as const, id })),
              { type: 'Project' as const, id: `WORKSPACE_${workspaceId}` },
            ]
          : [{ type: 'Project' as const, id: `WORKSPACE_${workspaceId}` }],
    }),
    createProject: build.mutation<
      Project,
      { workspaceId: string; name: string; description: string | null }
    >({
      query: ({ workspaceId, name, description }) => ({
        url: `/api/workspaces/${workspaceId}/projects`,
        method: 'POST',
        body: { name, description },
      }),
      invalidatesTags: (_result, _error, { workspaceId }) => [
        { type: 'Project', id: `WORKSPACE_${workspaceId}` },
      ],
    }),
    listProjectTemplates: build.query<ProjectTemplate[], string>({
      query: (workspaceId) =>
        `/api/workspaces/${workspaceId}/project-templates`,
      providesTags: (result, _error, workspaceId) =>
        result
          ? [
              ...result.map(({ id }) => ({
                type: 'ProjectTemplate' as const,
                id: `${workspaceId}_${id}`,
              })),
              {
                type: 'ProjectTemplate' as const,
                id: `WORKSPACE_${workspaceId}`,
              },
            ]
          : [{
              type: 'ProjectTemplate' as const,
              id: `WORKSPACE_${workspaceId}`,
            }],
    }),
    getProjectTemplate: build.query<
      ProjectTemplate,
      { workspaceId: string; templateId: string }
    >({
      query: ({ workspaceId, templateId }) =>
        `/api/workspaces/${workspaceId}/project-templates/${templateId}`,
      providesTags: (_result, _error, { workspaceId, templateId }) => [
        {
          type: 'ProjectTemplate',
          id: `${workspaceId}_${templateId}`,
        },
      ],
    }),
    createProjectTemplate: build.mutation<
      ProjectTemplate,
      { workspaceId: string; changes: CreateProjectTemplateRequest }
    >({
      query: ({ workspaceId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/project-templates`,
        method: 'POST',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId }) => [
        {
          type: 'ProjectTemplate',
          id: `WORKSPACE_${workspaceId}`,
        },
      ],
    }),
    updateProjectTemplate: build.mutation<
      ProjectTemplate,
      {
        workspaceId: string
        templateId: string
        changes: UpdateProjectTemplateRequest
      }
    >({
      query: ({ workspaceId, templateId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/project-templates/${templateId}`,
        method: 'PATCH',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, templateId }) => [
        {
          type: 'ProjectTemplate',
          id: `${workspaceId}_${templateId}`,
        },
        {
          type: 'ProjectTemplate',
          id: `WORKSPACE_${workspaceId}`,
        },
      ],
    }),
    duplicateProjectTemplate: build.mutation<
      ProjectTemplate,
      { workspaceId: string; templateId: string }
    >({
      query: ({ workspaceId, templateId }) => ({
        url: `/api/workspaces/${workspaceId}/project-templates/${templateId}/duplicate`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { workspaceId }) => [
        {
          type: 'ProjectTemplate',
          id: `WORKSPACE_${workspaceId}`,
        },
      ],
    }),
    deleteProjectTemplate: build.mutation<
      void,
      { workspaceId: string; templateId: string }
    >({
      query: ({ workspaceId, templateId }) => ({
        url: `/api/workspaces/${workspaceId}/project-templates/${templateId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { workspaceId, templateId }) => [
        {
          type: 'ProjectTemplate',
          id: `${workspaceId}_${templateId}`,
        },
        {
          type: 'ProjectTemplate',
          id: `WORKSPACE_${workspaceId}`,
        },
      ],
    }),
    createProjectFromTemplate: build.mutation<
      Project,
      {
        workspaceId: string
        templateId: string
        changes: CreateProjectFromTemplateRequest
      }
    >({
      query: ({ workspaceId, templateId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/project-templates/${templateId}/projects`,
        method: 'POST',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId }) => [
        {
          type: 'Project',
          id: `WORKSPACE_${workspaceId}`,
        },
      ],
    }),
    getProject: build.query<Project, { workspaceId: string; projectId: string }>({
      query: ({ workspaceId, projectId }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}`,
      providesTags: (_result, _error, { workspaceId, projectId }) => [
        { type: 'Project', id: projectId },
        { type: 'Project', id: `WORKSPACE_${workspaceId}` },
      ],
    }),
    updateProject: build.mutation<
      Project,
      { workspaceId: string; projectId: string; changes: UpdateProjectRequest }
    >({
      query: ({ workspaceId, projectId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}`,
        method: 'PATCH',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId }) => [
        { type: 'Project', id: projectId },
        { type: 'Project', id: `WORKSPACE_${workspaceId}` },
      ],
    }),
    archiveProject: build.mutation<
      void,
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId }) => [
        { type: 'Project', id: projectId },
        { type: 'Project', id: `WORKSPACE_${workspaceId}` },
      ],
    }),
    listWorkspaceMembers: build.query<Member[], string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}/members`,
      providesTags: (_result, _error, workspaceId) =>
        [{ type: 'WorkspaceMember', id: workspaceId }],
    }),
    addWorkspaceMember: build.mutation<
      Member,
      { workspaceId: string; email: string; role: WorkspaceRole }
    >({
      query: ({ workspaceId, email, role }) => ({
        url: `/api/workspaces/${workspaceId}/members`,
        method: 'POST',
        body: { email, role },
      }),
      invalidatesTags: (_result, _error, { workspaceId }) =>
        [{ type: 'WorkspaceMember', id: workspaceId }],
    }),
    updateWorkspaceMemberRole: build.mutation<
      Member,
      { workspaceId: string; userId: string; role: WorkspaceRole }
    >({
      query: ({ workspaceId, userId, role }) => ({
        url: `/api/workspaces/${workspaceId}/members/${userId}`,
        method: 'PATCH',
        body: { role },
      }),
      invalidatesTags: (_result, _error, { workspaceId }) => [
        { type: 'WorkspaceMember', id: workspaceId },
        { type: 'Workspace', id: workspaceId },
        { type: 'Workspace', id: 'LIST' },
      ],
    }),
    removeWorkspaceMember: build.mutation<
      void,
      { workspaceId: string; userId: string }
    >({
      query: ({ workspaceId, userId }) => ({
        url: `/api/workspaces/${workspaceId}/members/${userId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { workspaceId }) =>
        [
          { type: 'Workspace', id: 'LIST' },
          { type: 'Workspace', id: workspaceId },
          { type: 'WorkspaceMember', id: workspaceId },
          { type: 'ProjectMember', id: `WORKSPACE_${workspaceId}` },
        ],
    }),
    listWorkspaceInvitations: build.query<WorkspaceInvitation[], string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}/invitations`,
      providesTags: (_result, _error, workspaceId) =>
        [{ type: 'WorkspaceInvitation', id: workspaceId }],
    }),
    createWorkspaceInvitation: build.mutation<
      WorkspaceInvitation,
      { workspaceId: string; changes: CreateWorkspaceInvitationRequest }
    >({
      query: ({ workspaceId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/invitations`,
        method: 'POST',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId }) =>
        [{ type: 'WorkspaceInvitation', id: workspaceId }],
    }),
    cancelWorkspaceInvitation: build.mutation<
      void,
      { workspaceId: string; invitationId: string }
    >({
      query: ({ workspaceId, invitationId }) => ({
        url: `/api/workspaces/${workspaceId}/invitations/${invitationId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { workspaceId }) =>
        [{ type: 'WorkspaceInvitation', id: workspaceId }],
    }),
    acceptWorkspaceInvitation: build.mutation<WorkspaceInvitation, string>({
      query: (token) => ({
        url: `/api/invitations/${encodeURIComponent(token)}/accept`,
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'Workspace', id: 'LIST' }],
    }),
    declineWorkspaceInvitation: build.mutation<void, string>({
      query: (token) => ({
        url: `/api/invitations/${encodeURIComponent(token)}/decline`,
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'Workspace', id: 'LIST' }],
    }),
    listProjectMembers: build.query<
      Member[],
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/members`,
      providesTags: (_result, _error, { workspaceId, projectId }) =>
        [
          { type: 'ProjectMember', id: `${workspaceId}_${projectId}` },
          { type: 'ProjectMember', id: `WORKSPACE_${workspaceId}` },
        ],
    }),
    assignProjectMember: build.mutation<
      Member,
      { workspaceId: string; projectId: string; userId: string; role: ProjectRole }
    >({
      query: ({ workspaceId, projectId, userId, role }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/members`,
        method: 'POST',
        body: { userId, role },
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId }) =>
        [{ type: 'ProjectMember', id: `${workspaceId}_${projectId}` }],
    }),
    updateProjectMemberRole: build.mutation<
      Member,
      { workspaceId: string; projectId: string; userId: string; role: ProjectRole }
    >({
      query: ({ workspaceId, projectId, userId, role }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/members/${userId}`,
        method: 'PATCH',
        body: { role },
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId }) =>
        [{ type: 'ProjectMember', id: `${workspaceId}_${projectId}` }],
    }),
    removeProjectMember: build.mutation<
      void,
      { workspaceId: string; projectId: string; userId: string }
    >({
      query: ({ workspaceId, projectId, userId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/members/${userId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId }) =>
        [{ type: 'ProjectMember', id: `${workspaceId}_${projectId}` }],
    }),
  }),
})

export const {
  useListWorkspacesQuery,
  useGetWorkspaceQuery,
  useGetWorkspaceStatisticsQuery,
  useUpdateWorkspaceMutation,
  useArchiveWorkspaceMutation,
  useCreateWorkspaceMutation,
  useListProjectsQuery,
  useCreateProjectMutation,
  useListProjectTemplatesQuery,
  useGetProjectTemplateQuery,
  useCreateProjectTemplateMutation,
  useUpdateProjectTemplateMutation,
  useDuplicateProjectTemplateMutation,
  useDeleteProjectTemplateMutation,
  useCreateProjectFromTemplateMutation,
  useGetProjectQuery,
  useUpdateProjectMutation,
  useArchiveProjectMutation,
  useListWorkspaceMembersQuery,
  useAddWorkspaceMemberMutation,
  useUpdateWorkspaceMemberRoleMutation,
  useRemoveWorkspaceMemberMutation,
  useListWorkspaceInvitationsQuery,
  useCreateWorkspaceInvitationMutation,
  useCancelWorkspaceInvitationMutation,
  useAcceptWorkspaceInvitationMutation,
  useDeclineWorkspaceInvitationMutation,
  useListProjectMembersQuery,
  useAssignProjectMemberMutation,
  useUpdateProjectMemberRoleMutation,
  useRemoveProjectMemberMutation,
} = workspaceApi
