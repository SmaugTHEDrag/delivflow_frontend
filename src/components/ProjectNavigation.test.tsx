// @vitest-environment jsdom

import { configureStore } from '@reduxjs/toolkit'
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseApi } from '@/services/api/baseApi'
import authReducer, { setAccessToken, setAuthenticated } from '@/features/auth/authSlice'
import AppRoutes from '@/routes/AppRoutes'

const workspace = {
  id: 'workspace-1',
  name: 'Design Studio',
  slug: 'design-studio',
  ownerUserId: 'user-1',
  currentUserRole: 'OWNER',
  createdAt: '2026-12-05T00:00:00Z',
  updatedAt: '2026-12-05T00:00:00Z',
}

const project = {
  id: 'project-1',
  workspaceId: workspace.id,
  name: 'Website Refresh',
  description: 'Refresh the company website.',
  status: 'ACTIVE',
  createdByUserId: 'user-1',
  createdAt: '2026-12-05T00:00:00Z',
  updatedAt: '2026-12-05T00:00:00Z',
}

function createStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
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

describe('Project navigation routes', () => {
  let root: Root
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/me') {
        return jsonResponse({
          sub: 'subject-1',
          username: 'alex',
          email: 'alex@example.com',
          emailVerified: true,
          name: 'Alex Example',
          firstName: 'Alex',
          lastName: 'Example',
          avatarUrl: null,
        })
      }
      if (path === '/api/workspaces') return jsonResponse([workspace])
      if (path === `/api/workspaces/${workspace.id}`) return jsonResponse(workspace)
      if (path === `/api/workspaces/${workspace.id}/projects`) return jsonResponse([project])
      if (path === `/api/workspaces/${workspace.id}/projects/${project.id}`) return jsonResponse(project)
      if (path === `/api/workspaces/${workspace.id}/projects/${project.id}/members`) {
        return jsonResponse([{
          userId: 'user-1',
          fullName: 'Alex Example',
          email: 'alex@example.com',
          role: 'ADMIN',
          avatarUrl: null,
          keycloakId: 'subject-1',
        }])
      }
      if (path === `/api/workspaces/${workspace.id}/members`) return jsonResponse([])
      return jsonResponse([])
    }))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it.each([
    ['/workspaces/workspace-1', 'Home', null, 'Workspace home'],
    ['/workspaces/workspace-1/overview', 'Overview', null, 'Recent projects'],
    ['/workspaces/workspace-1/projects', 'Projects', null, 'Find and manage projects'],
    ['/workspaces/workspace-1/members', 'Workspace members', null, 'Workspace Members'],
    ['/workspaces/workspace-1/projects/project-1/overview', null, 'Overview', 'Project overview'],
    ['/workspaces/workspace-1/projects/project-1/members', null, 'Members', 'Project Members'],
    ['/workspaces/workspace-1/projects/project-1', null, 'Details', 'Project information'],
  ])('matches navigation exactly at %s', async (
    path,
    activeWorkspaceLink,
    activeProjectTab,
    expectedPageContent,
  ) => {
    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={createStore()}>
            <MemoryRouter initialEntries={[path]}>
              <AppRoutes />
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    for (let attempt = 0; attempt < 20; attempt += 1) {
      const projectTabs = container.querySelector('nav[aria-label="Project navigation"]')
      const workspaceLinks = container.querySelector('aside nav')
      const activeWorkspace = Array.from(
        workspaceLinks?.querySelectorAll('a[aria-current="page"]') ?? [],
      ).some((link) => link.textContent?.trim() === activeWorkspaceLink)
      const ready = activeProjectTab
        ? projectTabs?.querySelectorAll('a').length === 3
          && container.textContent?.includes(expectedPageContent) === true
        : activeWorkspace
          && container.textContent?.includes(expectedPageContent) === true
      if (ready) break
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    const sidebar = container.querySelector('aside')
    const activeSidebarLabels = Array.from(
      sidebar?.querySelectorAll('a[aria-current="page"]') ?? [],
    ).map((link) => link.textContent?.trim())
    const projectNavigation = container.querySelector('nav[aria-label="Project navigation"]')
    const activeTabs = Array.from(
      projectNavigation?.querySelectorAll('a[aria-current="page"]') ?? [],
    ).map((link) => link.textContent?.trim())

    expect(sidebar?.textContent).not.toContain('Project members')
    expect(sidebar?.textContent).not.toContain('Project details')
    expect(activeSidebarLabels).toEqual(activeWorkspaceLink ? [activeWorkspaceLink] : [])
    expect(activeTabs).toEqual(activeProjectTab ? [activeProjectTab] : [])
    expect(container.textContent).toContain(expectedPageContent)
    if (activeProjectTab) {
      expect(container.textContent).toContain('Website Refresh')
      expect(container.querySelector('nav[aria-label="Breadcrumb"]')?.textContent)
        .toContain('Design Studio')
    } else {
      expect(projectNavigation).toBeNull()
    }
  })
})
