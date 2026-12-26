// @vitest-environment jsdom

import { configureStore } from '@reduxjs/toolkit'
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseApi } from '@/services/api/baseApi'
import authReducer, { setAccessToken, setAuthenticated } from '@/features/auth/authSlice'
import onboardingReducer from '@/features/onboarding/onboardingSlice'
import AppRoutes from '@/routes/AppRoutes'

function createAppTestStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      onboarding: onboardingReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  })
  store.dispatch(setAccessToken({ accessToken: 'access-current', expiresIn: 300 }))
  store.dispatch(setAuthenticated())
  return store
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function waitForCondition(check: () => boolean, attempts = 25) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (check()) return
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
    })
  }
}

const baseUser = {
  sub: 'user-sub-1',
  username: 'linh',
  email: 'linh@example.com',
  emailVerified: true,
  name: 'Linh Nguyen',
  firstName: 'Linh',
  lastName: 'Nguyen',
  avatarUrl: null,
}

const ownerWorkspace = {
  id: 'ws-1',
  name: 'Sunrise Studio',
  slug: 'sunrise-studio',
  ownerUserId: 'user-1',
  currentUserRole: 'OWNER' as const,
  createdAt: '2026-12-20T00:00:00Z',
  updatedAt: '2026-12-20T00:00:00Z',
}

const activeProject = {
  id: 'proj-1',
  workspaceId: 'ws-1',
  name: 'Brand Portal',
  description: 'Client portal build',
  status: 'ACTIVE' as const,
  createdByUserId: 'user-1',
  createdAt: '2026-12-20T00:00:00Z',
  updatedAt: '2026-12-20T00:00:00Z',
  totalSubmittedDeliverables: 1,
  approvedDeliverables: 0,
  inReviewDeliverables: 1,
  changesRequestedDeliverables: 0,
  progressPercentage: 0,
}

describe('User Onboarding & Interactive Guidance', () => {
  let root: Root
  let container: HTMLDivElement

  beforeEach(() => {
    window.localStorage.clear()
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    window.localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('shows the welcome experience to a first-time user and opens the checklist on Get Started', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/me') return jsonResponse(baseUser)
      if (path === '/api/workspaces') return jsonResponse([])
      if (path === '/api/notifications/summary') return jsonResponse({ unreadCount: 0 })
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={createAppTestStore()}>
            <MemoryRouter initialEntries={['/dashboard']}>
              <AppRoutes />
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    await waitForCondition(() =>
      Boolean(container.querySelector('[role="dialog"][aria-labelledby="welcome-onboarding-title"]')),
    )

    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog?.textContent).toContain('Welcome to DelivFlow, Linh')
    expect(dialog?.textContent).toContain('Manage Workspaces')
    expect(dialog?.textContent).toContain('Organize Projects')
    expect(dialog?.textContent).toContain('Manage Deliverables')
    expect(dialog?.textContent).toContain('Review project progress')
    expect(dialog?.textContent).toContain('Manage invoices and notifications')

    const getStartedBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Get Started',
    )
    expect(getStartedBtn).toBeDefined()

    await act(async () => {
      getStartedBtn?.click()
    })

    expect(container.querySelector('[aria-labelledby="welcome-onboarding-title"]')).toBeNull()
    const checklist = container.querySelector('#getting-started-checklist')
    expect(checklist).not.toBeNull()
    expect(checklist?.textContent).toContain('0 of 4 completed')
    expect(checklist?.textContent).toContain('Set up or join a Workspace')
    expect(checklist?.textContent).toContain('Create the first Project')
    expect(checklist?.textContent).toContain('Add a Deliverable')
    expect(checklist?.textContent).toContain('Invite a Workspace member')
    expect(checklist?.textContent).toContain('Create workspace')
  })

  it('allows skipping onboarding and does not restart on subsequent login or refresh', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/me') return jsonResponse(baseUser)
      if (path === '/api/workspaces') return jsonResponse([])
      if (path === '/api/notifications/summary') return jsonResponse({ unreadCount: 0 })
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <Provider store={createAppTestStore()}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </Provider>,
      )
    })

    await waitForCondition(() =>
      Boolean(container.querySelector('[aria-labelledby="welcome-onboarding-title"]')),
    )

    const skipBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Skip for Now',
    )
    await act(async () => {
      skipBtn?.click()
    })

    expect(container.querySelector('[aria-labelledby="welcome-onboarding-title"]')).toBeNull()
    expect(container.querySelector('#getting-started-checklist')).toBeNull()

    // Simulate browser refresh / returning user session with a brand-new Redux store
    await act(async () => root.unmount())
    root = createRoot(container)

    await act(async () => {
      root.render(
        <Provider store={createAppTestStore()}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </Provider>,
      )
    })

    await waitForCondition(() =>
      Boolean(container.textContent?.includes('Create your first workspace')),
    )
    expect(container.querySelector('[aria-labelledby="welcome-onboarding-title"]')).toBeNull()
    expect(container.querySelector('#getting-started-checklist')).toBeNull()
  })

  it('does not force invited users to create a workspace and filters irrelevant owner/admin steps', async () => {
    const invitedWorkspace = {
      ...ownerWorkspace,
      id: 'ws-invited',
      name: 'Client Agency',
      currentUserRole: 'MEMBER' as const,
    }

    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/me') return jsonResponse({ ...baseUser, sub: 'invited-member-sub' })
      if (path === '/api/workspaces') return jsonResponse([invitedWorkspace])
      if (path === '/api/workspaces/ws-invited/projects') return jsonResponse([{ ...activeProject, workspaceId: 'ws-invited', totalSubmittedDeliverables: 0 }])
      if (path === '/api/workspaces/ws-invited/statistics') {
        return jsonResponse({
          totalProjects: 1,
          activeProjects: 1,
          completedProjects: 0,
          onHoldProjects: 0,
          archivedProjects: 0,
        })
      }
      if (path === '/api/workspaces/ws-invited/deliverable-insights') {
        return jsonResponse({
          totalDeliverables: 0,
          draftDeliverables: 0,
          inReviewDeliverables: 0,
          changesRequestedDeliverables: 0,
          approvedDeliverables: 0,
          archivedDeliverables: 0,
          pendingClientReviews: 0,
        })
      }
      if (path === '/api/notifications/summary') return jsonResponse({ unreadCount: 0 })
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <Provider store={createAppTestStore()}>
          <MemoryRouter initialEntries={['/workspaces/ws-invited']}>
            <AppRoutes />
          </MemoryRouter>
        </Provider>,
      )
    })

    await waitForCondition(() =>
      Boolean(container.querySelector('[aria-labelledby="welcome-onboarding-title"]')),
    )

    const getStartedBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Get Started',
    )
    await act(async () => {
      getStartedBtn?.click()
    })

    const checklist = container.querySelector('#getting-started-checklist')
    expect(checklist).not.toBeNull()
    // Workspace step is already completed; no Create workspace button in checklist
    expect(checklist?.textContent).toContain('Set up or join a Workspace')
    expect(checklist?.textContent).toContain('Connected to Client Agency.')
    expect(checklist?.textContent).not.toContain('Create workspace')
    // Member role cannot create projects or invite workspace members
    expect(checklist?.textContent).not.toContain('Create the first Project')
    expect(checklist?.textContent).not.toContain('Invite a Workspace member')
    // Relevant step for assigned project member is shown
    expect(checklist?.textContent).toContain('Add a Deliverable')
    expect(checklist?.textContent).toContain('1 of 2 completed')
  })

  it('marks all steps completed automatically without asking to repeat actions, and supports dismiss and reopen', async () => {
    window.localStorage.setItem(
      'delivflow.onboarding.v1:user-sub-1',
      JSON.stringify({
        welcomeHandled: true,
        checklistDismissed: false,
        skipped: false,
        dismissedTips: [],
      }),
    )

    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/me') return jsonResponse(baseUser)
      if (path === '/api/workspaces') return jsonResponse([ownerWorkspace])
      if (path === '/api/workspaces/ws-1/projects') return jsonResponse([activeProject])
      if (path === '/api/workspaces/ws-1/statistics') {
        return jsonResponse({
          totalProjects: 1,
          activeProjects: 1,
          completedProjects: 0,
          onHoldProjects: 0,
          archivedProjects: 0,
        })
      }
      if (path === '/api/workspaces/ws-1/deliverable-insights') {
        return jsonResponse({
          totalDeliverables: 2,
          draftDeliverables: 1,
          inReviewDeliverables: 1,
          changesRequestedDeliverables: 0,
          approvedDeliverables: 0,
          archivedDeliverables: 0,
          pendingClientReviews: 1,
        })
      }
      if (path === '/api/workspaces/ws-1/members') {
        return jsonResponse([
          {
            userId: 'user-1',
            fullName: 'Linh Nguyen',
            email: 'linh@example.com',
            role: 'OWNER',
            avatarUrl: null,
            keycloakId: 'user-sub-1',
          },
          {
            userId: 'user-2',
            fullName: 'Minh Tran',
            email: 'minh@example.com',
            role: 'MEMBER',
            avatarUrl: null,
            keycloakId: 'user-sub-2',
          },
        ])
      }
      if (path === '/api/workspaces/ws-1/invitations') return jsonResponse([])
      if (path === '/api/notifications/summary') return jsonResponse({ unreadCount: 0 })
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <Provider store={createAppTestStore()}>
          <MemoryRouter initialEntries={['/workspaces/ws-1']}>
            <AppRoutes />
          </MemoryRouter>
        </Provider>,
      )
    })

    await waitForCondition(() =>
      Boolean(container.querySelector('#getting-started-checklist')?.textContent?.includes('4 of 4 completed')),
    )

    const checklist = container.querySelector('#getting-started-checklist')
    expect(checklist?.textContent).toContain('4 of 4 completed')
    expect(checklist?.textContent).toContain('You have completed all initial setup steps for this workspace.')
    expect(checklist?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('100')
    // No action buttons or links asking user to repeat completed actions
    expect(checklist?.querySelectorAll('a').length).toBe(0)
    expect(checklist?.textContent).not.toContain('Create workspace')
    expect(checklist?.textContent).not.toContain('Create project')
    expect(checklist?.textContent).not.toContain('Open deliverables')
    expect(checklist?.textContent).not.toContain('Invite member')

    // Dismiss checklist
    const dismissBtn = container.querySelector('button[aria-label="Dismiss getting started checklist"]') as HTMLButtonElement
    expect(dismissBtn).not.toBeNull()
    await act(async () => {
      dismissBtn.click()
    })
    expect(container.querySelector('#getting-started-checklist')).toBeNull()

    // Reopen checklist from header button
    const headerTrigger = Array.from(container.querySelectorAll<HTMLButtonElement>('header button')).find(
      (btn) => btn.textContent?.includes('Getting started'),
    )
    expect(headerTrigger?.getAttribute('aria-expanded')).toBe('false')
    await act(async () => {
      headerTrigger?.click()
    })
    expect(container.querySelector('#getting-started-checklist')).not.toBeNull()
    expect(headerTrigger?.getAttribute('aria-expanded')).toBe('true')
  })

  it('displays at most one contextual tooltip at a time and advances cleanly on dismissal', async () => {
    window.localStorage.setItem(
      'delivflow.onboarding.v1:user-sub-1',
      JSON.stringify({
        welcomeHandled: true,
        checklistDismissed: true,
        skipped: false,
        dismissedTips: [],
      }),
    )

    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/me') return jsonResponse(baseUser)
      if (path === '/api/workspaces') return jsonResponse([ownerWorkspace])
      if (path === '/api/workspaces/ws-1') return jsonResponse(ownerWorkspace)
      if (path === '/api/workspaces/ws-1/projects') return jsonResponse([])
      if (path === '/api/notifications/summary') return jsonResponse({ unreadCount: 0 })
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <Provider store={createAppTestStore()}>
          <MemoryRouter initialEntries={['/workspaces/ws-1/projects']}>
            <AppRoutes />
          </MemoryRouter>
        </Provider>,
      )
    })

    // On WorkspaceProjectsPage with 0 projects, 3 tips are eligible (project-creation, workspace-nav, notifications),
    // but strictly 1 may render at a time.
    await waitForCondition(() =>
      container.querySelectorAll('[role="region"][aria-label^="Guidance:"]').length > 0,
    )

    let activeGuidance = container.querySelectorAll('[role="region"][aria-label^="Guidance:"]')
    expect(activeGuidance).toHaveLength(1)
    expect(activeGuidance[0]?.getAttribute('aria-label')).toBe('Guidance: Create a project')

    // Dismiss via Got it -> advances to Workspace navigation (still strictly 1 visible)
    const gotItBtn = Array.from(activeGuidance[0]?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Got it',
    )
    await act(async () => {
      gotItBtn?.click()
    })

    activeGuidance = container.querySelectorAll('[role="region"][aria-label^="Guidance:"]')
    expect(activeGuidance).toHaveLength(1)
    expect(activeGuidance[0]?.getAttribute('aria-label')).toBe('Guidance: Workspace navigation')

    // Dismiss via Escape key -> advances to Stay updated (Notifications)
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })

    activeGuidance = container.querySelectorAll('[role="region"][aria-label^="Guidance:"]')
    expect(activeGuidance).toHaveLength(1)
    expect(activeGuidance[0]?.getAttribute('aria-label')).toBe('Guidance: Stay updated')
  })

  it('does not interrupt an established returning owner on a fresh browser while keeping the checklist accessible', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/me') return jsonResponse(baseUser)
      if (path === '/api/workspaces') return jsonResponse([ownerWorkspace])
      if (path === '/api/workspaces/ws-1/projects') return jsonResponse([activeProject])
      if (path === '/api/workspaces/ws-1/statistics') {
        return jsonResponse({
          totalProjects: 1,
          activeProjects: 1,
          completedProjects: 0,
          onHoldProjects: 0,
          archivedProjects: 0,
        })
      }
      if (path === '/api/notifications/summary') return jsonResponse({ unreadCount: 0 })
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <Provider store={createAppTestStore()}>
          <MemoryRouter initialEntries={['/workspaces/ws-1']}>
            <AppRoutes />
          </MemoryRouter>
        </Provider>,
      )
    })

    await waitForCondition(() =>
      Boolean(container.textContent?.includes('Brand Portal')),
    )

    expect(container.querySelector('[aria-labelledby="welcome-onboarding-title"]')).toBeNull()
    expect(container.querySelector('#getting-started-checklist')).toBeNull()

    const headerTrigger = Array.from(container.querySelectorAll<HTMLButtonElement>('header button')).find(
      (btn) => btn.textContent?.includes('Getting started'),
    )
    expect(headerTrigger).toBeDefined()
    // Mobile-accessible sr-only + sm:not-sr-only label is preserved in DOM
    expect(headerTrigger?.querySelector('.sr-only.sm\\:not-sr-only')?.textContent).toBe('Getting started')
  })
})
