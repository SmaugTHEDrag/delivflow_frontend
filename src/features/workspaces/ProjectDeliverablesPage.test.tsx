// @vitest-environment jsdom

import { configureStore } from '@reduxjs/toolkit'
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseApi } from '@/services/api/baseApi'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import ProjectDeliverablesPage from './ProjectDeliverablesPage'

function createStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
  store.dispatch(setAccessToken({ accessToken: 'access-current', expiresIn: 300 }))
  return store
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('ProjectDeliverablesPage', () => {
  let root: Root
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('shows the redesigned empty state and real summary totals', async () => {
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
          firstName: 'Alex',
          lastName: 'Example',
          avatarUrl: null,
        })
      }
      if (path === '/api/workspaces/workspace-1') {
        return jsonResponse({
          id: 'workspace-1',
          name: 'Example Studio',
          slug: 'example-studio',
          ownerUserId: 'owner-1',
          currentUserRole: 'OWNER',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        })
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1') {
        return jsonResponse({
          id: 'project-1',
          workspaceId: 'workspace-1',
          name: 'Brand refresh',
          description: 'Website and identity refresh',
          status: 'ACTIVE',
          createdByUserId: 'owner-1',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        })
      }
      if (path.endsWith('/members')) return jsonResponse([])
      if (path.endsWith('/deliverables')) return jsonResponse([])
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={createStore()}>
            <MemoryRouter initialEntries={['/workspaces/workspace-1/projects/project-1/deliverables']}>
              <Routes>
                <Route
                  path="/workspaces/:workspaceId/projects/:projectId/deliverables"
                  element={<ProjectDeliverablesPage />}
                />
              </Routes>
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    for (let attempt = 0; attempt < 20 && !container.textContent?.includes('No deliverables yet'); attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    expect(container.textContent).toContain('Deliverables')
    expect(container.textContent).toContain('Brand refresh')
    expect(container.textContent).toContain('Total deliverables')
    expect(container.textContent).toContain('No deliverables yet')
  })
})
