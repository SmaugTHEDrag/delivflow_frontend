import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Circle, ListChecks, X } from 'lucide-react'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import {
  useGetWorkspaceStatisticsQuery,
  useListProjectsQuery,
  useListWorkspaceInvitationsQuery,
  useListWorkspaceMembersQuery,
  useListWorkspacesQuery,
} from '@/features/workspaces/workspaceApi'
import { useGetWorkspaceDeliverableInsightsQuery } from '@/features/workspaces/deliverableApi'
import CreateWorkspaceDialog from '@/features/workspaces/CreateWorkspaceDialog'
import CreateProjectDialog from '@/features/workspaces/CreateProjectDialog'
import type { Project, Workspace } from '@/features/workspaces/workspaceTypes'
import { Surface } from '@/components/AuthenticatedPage'
import { loadOnboardingPreferences } from './onboardingStorage'
import {
  dismissChecklist,
  hydrateOnboarding,
  reopenChecklist,
  resetOnboardingSession,
  selectOnboardingState,
  setWelcomeOpen,
  skipOnboarding,
  startOnboarding,
} from './onboardingSlice'
import WelcomeModal from './WelcomeModal'

export interface ChecklistStep {
  id: 'workspace' | 'project' | 'deliverable' | 'member'
  title: string
  description: string
  completed: boolean
  actionLabel?: string
  actionTo?: string
  onAction?: () => void
  helperText?: string
}

function useOnboardingController(
  activeWorkspaceId?: string,
  options?: { syncWelcome?: boolean },
) {
  const dispatch = useAppDispatch()
  const onboarding = useAppSelector(selectOnboardingState)
  const sliceAvailable = Boolean(onboarding)

  const { currentData: currentUser } = useGetCurrentUserQuery(undefined, {
    skip: !sliceAvailable,
  })
  const userKey = typeof currentUser?.sub === 'string' && currentUser.sub.trim().length > 0
    ? currentUser.sub.trim()
    : null

  useEffect(() => {
    if (!sliceAvailable) return
    if (!userKey) {
      if (onboarding?.userKey) {
        dispatch(resetOnboardingSession())
      }
      return
    }
    if (onboarding?.userKey !== userKey) {
      dispatch(
        hydrateOnboarding({
          userKey,
          preferences: loadOnboardingPreferences(userKey),
        }),
      )
    }
  }, [dispatch, onboarding?.userKey, sliceAvailable, userKey])

  const isHydrated = Boolean(sliceAvailable && userKey && onboarding?.userKey === userKey)

  const {
    currentData: workspaces,
    isLoading: workspacesLoading,
    isError: workspacesError,
  } = useListWorkspacesQuery(undefined, { skip: !isHydrated })

  const activeWorkspace = useMemo(() => {
    if (!workspaces?.length) return undefined
    return activeWorkspaceId
      ? workspaces.find((item) => item.id === activeWorkspaceId) ?? workspaces[0]
      : workspaces[0]
  }, [activeWorkspaceId, workspaces])

  const workspaceRole = activeWorkspace?.currentUserRole
  const canCreateProject = !activeWorkspace || workspaceRole === 'OWNER'
  const canInviteMembers =
    !activeWorkspace || workspaceRole === 'OWNER' || workspaceRole === 'ADMIN'

  const {
    currentData: projects,
    isLoading: projectsLoading,
  } = useListProjectsQuery(activeWorkspace?.id ?? '', {
    skip: !isHydrated || !activeWorkspace,
  })

  const { currentData: statistics } = useGetWorkspaceStatisticsQuery(
    activeWorkspace?.id ?? '',
    { skip: !isHydrated || !activeWorkspace },
  )

  const { currentData: deliverableInsights } = useGetWorkspaceDeliverableInsightsQuery(
    activeWorkspace?.id ?? '',
    { skip: !isHydrated || !activeWorkspace },
  )

  const { currentData: members } = useListWorkspaceMembersQuery(
    activeWorkspace?.id ?? '',
    { skip: !isHydrated || !activeWorkspace || !canInviteMembers },
  )

  const { currentData: invitations } = useListWorkspaceInvitationsQuery(
    activeWorkspace?.id ?? '',
    { skip: !isHydrated || !activeWorkspace || !canInviteMembers },
  )

  const workspacesReady = isHydrated && !workspacesLoading && !workspacesError && Array.isArray(workspaces)
  const ownsAnyWorkspace = Boolean(
    workspaces?.some((workspace) => workspace.currentUserRole === 'OWNER'),
  )
  const totalProjects = Math.max(statistics?.totalProjects ?? 0, projects?.length ?? 0)
  const projectsReadyForOwner = !ownsAnyWorkspace || (Array.isArray(projects) && !projectsLoading)

  // First-time welcome eligibility:
  // - New user without workspaces yet
  // - User joining via invitation (member/admin of workspaces, owns none) on first entry
  // - New workspace owner who has not created any projects yet and hasn't handled welcome
  const shouldOpenWelcome = Boolean(
    isHydrated
      && onboarding
      && !onboarding.welcomeHandled
      && workspacesReady
      && projectsReadyForOwner
      && (!ownsAnyWorkspace || totalProjects === 0),
  )

  const syncWelcome = options?.syncWelcome ?? false

  useEffect(() => {
    if (!syncWelcome || !isHydrated || !onboarding) return
    if (onboarding.welcomeOpen !== shouldOpenWelcome) {
      dispatch(setWelcomeOpen(shouldOpenWelcome))
    }
  }, [dispatch, isHydrated, onboarding, shouldOpenWelcome, syncWelcome])

  const hasWorkspace = Boolean(workspaces && workspaces.length > 0)
  const hasProject = hasWorkspace && totalProjects > 0
  const hasDeliverable = Boolean(
    hasWorkspace
      && ((deliverableInsights?.totalDeliverables ?? 0) > 0
        || projects?.some((project) => (project.totalSubmittedDeliverables ?? 0) > 0)),
  )
  const hasInvitedOrAddedMember = Boolean(
    hasWorkspace && ((members?.length ?? 0) > 1 || (invitations?.length ?? 0) > 0),
  )

  const showDeliverableStep =
    !activeWorkspace
    || workspaceRole === 'OWNER'
    || workspaceRole === 'ADMIN'
    || hasProject
    || hasDeliverable

  return {
    isHydrated,
    currentUser,
    onboarding,
    workspaces: workspaces ?? [],
    activeWorkspace,
    firstProject: projects?.[0],
    canCreateProject,
    canInviteMembers,
    showDeliverableStep,
    hasWorkspace,
    hasProject,
    hasDeliverable,
    hasInvitedOrAddedMember,
  }
}

export function OnboardingExperience({
  activeWorkspaceId,
}: {
  activeWorkspaceId?: string
}) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false)
  const [createProjectOpen, setCreateProjectOpen] = useState(false)

  const {
    isHydrated,
    currentUser,
    onboarding,
    activeWorkspace,
    firstProject,
    canCreateProject,
    canInviteMembers,
    showDeliverableStep,
    hasWorkspace,
    hasProject,
    hasDeliverable,
    hasInvitedOrAddedMember,
  } = useOnboardingController(activeWorkspaceId, { syncWelcome: true })

  const steps = useMemo<ChecklistStep[]>(() => {
    const list: ChecklistStep[] = [
      {
        id: 'workspace',
        title: 'Set up or join a Workspace',
        description: hasWorkspace
          ? `Connected to ${activeWorkspace?.name ?? 'your workspace'}.`
          : 'Create a workspace for your team or join one from an invitation.',
        completed: hasWorkspace,
        actionLabel: hasWorkspace ? undefined : 'Create workspace',
        onAction: hasWorkspace ? undefined : () => setCreateWorkspaceOpen(true),
      },
    ]

    if (canCreateProject) {
      list.push({
        id: 'project',
        title: 'Create the first Project',
        description: 'Organize deliverables, members, and invoices inside a project.',
        completed: hasProject,
        actionLabel: !hasProject && activeWorkspace ? 'Create project' : undefined,
        onAction:
          !hasProject && activeWorkspace ? () => setCreateProjectOpen(true) : undefined,
        helperText: !hasProject && !activeWorkspace ? 'Set up a workspace first' : undefined,
      })
    }

    if (showDeliverableStep) {
      list.push({
        id: 'deliverable',
        title: 'Add a Deliverable',
        description: 'Create a deliverable draft to manage versions and client reviews.',
        completed: hasDeliverable,
        actionLabel:
          !hasDeliverable && activeWorkspace && firstProject
            ? 'Open deliverables'
            : undefined,
        actionTo:
          !hasDeliverable && activeWorkspace && firstProject
            ? `/workspaces/${activeWorkspace.id}/projects/${firstProject.id}/deliverables`
            : undefined,
        helperText:
          !hasDeliverable && (!activeWorkspace || !firstProject)
            ? 'Available once a project is created'
            : undefined,
      })
    }

    if (canInviteMembers) {
      list.push({
        id: 'member',
        title: 'Invite a Workspace member',
        description: 'Add teammates or invite collaborators to your workspace.',
        completed: hasInvitedOrAddedMember,
        actionLabel:
          !hasInvitedOrAddedMember && activeWorkspace ? 'Invite member' : undefined,
        actionTo:
          !hasInvitedOrAddedMember && activeWorkspace
            ? `/workspaces/${activeWorkspace.id}/members`
            : undefined,
        helperText:
          !hasInvitedOrAddedMember && !activeWorkspace
            ? 'Set up a workspace first'
            : undefined,
      })
    }

    return list
  }, [
    activeWorkspace,
    canCreateProject,
    canInviteMembers,
    firstProject,
    hasDeliverable,
    hasInvitedOrAddedMember,
    hasProject,
    hasWorkspace,
    showDeliverableStep,
  ])

  if (!isHydrated || !onboarding) return null

  const completedCount = steps.filter((step) => step.completed).length
  const totalCount = steps.length
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100
  const allCompleted = totalCount > 0 && completedCount === totalCount

  const showChecklist =
    onboarding.welcomeHandled && !onboarding.checklistDismissed && !onboarding.welcomeOpen

  return (
    <>
      <WelcomeModal
        open={onboarding.welcomeOpen}
        firstName={currentUser?.firstName}
        onGetStarted={() => dispatch(startOnboarding())}
        onSkip={() => dispatch(skipOnboarding())}
      />

      {showChecklist && (
        <div className="mx-auto w-full max-w-[1180px] px-5 pt-6 md:px-8">
          <Surface
            id="getting-started-checklist"
            className="border-blue-100 p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-[#172033]">Getting started</h2>
                  <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                    {completedCount} of {totalCount} completed
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {allCompleted
                    ? 'You have completed all initial setup steps for this workspace.'
                    : 'Complete these steps at your own pace to set up your workflow.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss getting started checklist"
                onClick={() => dispatch(dismissChecklist())}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                <X size={14} aria-hidden="true" />
                Dismiss
              </button>
            </div>

            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Getting started progress"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[#2563EB] transition-[width]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2" aria-label="Getting started steps">
              {steps.map((step) => (
                <li
                  key={step.id}
                  className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-3 ${
                    step.completed
                      ? 'border-slate-100 bg-slate-50/70'
                      : 'border-slate-200/90 bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    {step.completed ? (
                      <CheckCircle2
                        size={18}
                        className="mt-0.5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        size={18}
                        className="mt-0.5 shrink-0 text-slate-300"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold ${
                          step.completed ? 'text-slate-500 line-through' : 'text-[#172033]'
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-slate-500">
                        {step.description}
                      </p>
                      {!step.completed && step.helperText && (
                        <p className="mt-1 text-[11px] font-medium text-slate-400">
                          {step.helperText}
                        </p>
                      )}
                    </div>
                  </div>

                  {!step.completed && step.actionLabel && step.onAction && (
                    <button
                      type="button"
                      onClick={step.onAction}
                      className="shrink-0 rounded-lg bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                    >
                      {step.actionLabel}
                    </button>
                  )}

                  {!step.completed && step.actionLabel && step.actionTo && (
                    <Link
                      to={step.actionTo}
                      className="shrink-0 rounded-lg bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                    >
                      {step.actionLabel}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </Surface>
        </div>
      )}

      {createWorkspaceOpen && (
        <CreateWorkspaceDialog
          open={createWorkspaceOpen}
          onClose={() => setCreateWorkspaceOpen(false)}
          onCreated={(workspace: Workspace) => {
            setCreateWorkspaceOpen(false)
            navigate(`/workspaces/${workspace.id}`)
          }}
        />
      )}

      {createProjectOpen && activeWorkspace && (
        <CreateProjectDialog
          workspaceId={activeWorkspace.id}
          open={createProjectOpen}
          onClose={() => setCreateProjectOpen(false)}
          onCreated={(project: Project) => {
            setCreateProjectOpen(false)
            navigate(`/workspaces/${activeWorkspace.id}/projects/${project.id}/overview`)
          }}
        />
      )}
    </>
  )
}

export function OnboardingChecklistTrigger({
  activeWorkspaceId,
}: {
  activeWorkspaceId?: string
}) {
  const dispatch = useAppDispatch()
  const {
    isHydrated,
    onboarding,
    canCreateProject,
    canInviteMembers,
    showDeliverableStep,
    hasWorkspace,
    hasProject,
    hasDeliverable,
    hasInvitedOrAddedMember,
  } = useOnboardingController(activeWorkspaceId)

  if (!isHydrated || !onboarding) return null

  const statuses = [
    hasWorkspace,
    ...(canCreateProject ? [hasProject] : []),
    ...(showDeliverableStep ? [hasDeliverable] : []),
    ...(canInviteMembers ? [hasInvitedOrAddedMember] : []),
  ]
  const completedCount = statuses.filter(Boolean).length
  const totalCount = statuses.length
  const isChecklistOpen =
    onboarding.welcomeHandled && !onboarding.checklistDismissed && !onboarding.welcomeOpen

  return (
    <button
      type="button"
      aria-expanded={isChecklistOpen}
      aria-controls={isChecklistOpen ? 'getting-started-checklist' : undefined}
      onClick={() => {
        if (isChecklistOpen) {
          dispatch(dismissChecklist())
        } else {
          dispatch(reopenChecklist())
        }
      }}
      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
        isChecklistOpen
          ? 'border-blue-200 bg-[#EFF6FF] text-[#2563EB]'
          : 'border-[#E7EDF5] bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      <ListChecks size={15} aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">Getting started</span>
      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
        {completedCount}/{totalCount}
      </span>
    </button>
  )
}
