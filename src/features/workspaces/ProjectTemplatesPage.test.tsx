// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import ProjectTemplatesPage from './ProjectTemplatesPage'

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  })
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function template() {
  return {
    id: 'template-1',
    workspaceId: 'workspace-1',
    name: 'Website',
    description: 'Reusable setup',
    defaultProjectName: 'Website',
    defaultProjectDescription: 'Launch',
    createdByUserId: 'user-1',
    createdAt: '2026-12-13T00:00:00Z',
    updatedAt: '2026-12-13T00:00:00Z',
  }
}

describe('ProjectTemplatesPage', () => {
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

  it('renders member access as read-only', async () => {
    const store = createStore()
    store.dispatch(setAccessToken({ accessToken: 'test-token', expiresIn: 300 }))
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo)
      const path = new URL(request.url).pathname
      if (path === '/api/workspaces/workspace-1') {
        return jsonResponse({
          id: 'workspace-1',
          name: 'Acme',
          slug: 'acme',
          ownerUserId: 'owner-1',
          currentUserRole: 'MEMBER',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
        })
      }
      if (path === '/api/workspaces/workspace-1/project-templates') {
        return jsonResponse([template()])
      }
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <MemoryRouter initialEntries={['/workspaces/workspace-1/project-templates']}>
              <Routes>
                <Route
                  path="/workspaces/:workspaceId/project-templates"
                  element={<ProjectTemplatesPage />}
                />
              </Routes>
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })
    for (let attempt = 0; attempt < 10 && !container.textContent?.includes('Website'); attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    expect(container.textContent).toContain('Website')
    expect(container.textContent).toContain('View details')
    expect(container.textContent).not.toContain('New template')
    expect(container.textContent).not.toContain('Duplicate')
  })

  it('shows management actions for workspace administrators', async () => {
    const store = createStore()
    store.dispatch(setAccessToken({ accessToken: 'test-token', expiresIn: 300 }))
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo)
      const path = new URL(request.url).pathname
      if (path === '/api/workspaces/workspace-1') {
        return jsonResponse({
          id: 'workspace-1',
          name: 'Acme',
          slug: 'acme',
          ownerUserId: 'owner-1',
          currentUserRole: 'ADMIN',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
        })
      }
      if (path === '/api/workspaces/workspace-1/project-templates') {
        return jsonResponse([template()])
      }
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <Provider store={store}>
          <MemoryRouter initialEntries={['/workspaces/workspace-1/project-templates']}>
            <Routes>
              <Route
                path="/workspaces/:workspaceId/project-templates"
                element={<ProjectTemplatesPage />}
              />
            </Routes>
          </MemoryRouter>
        </Provider>,
      )
    })
    for (let attempt = 0; attempt < 10 && !container.textContent?.includes('New template'); attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    expect(container.textContent).toContain('New template')
    expect(container.textContent).toContain('Edit')
    expect(container.textContent).toContain('Duplicate')
    expect(container.textContent).toContain('Delete')
  })
})
