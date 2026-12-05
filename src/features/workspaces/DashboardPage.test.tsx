// @vitest-environment jsdom

import { configureStore } from '@reduxjs/toolkit'
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseApi } from '@/services/api/baseApi'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import { authApi } from '@/features/auth/authApi'
import DashboardShell from '@/components/DashboardShell'
import DashboardPage from './DashboardPage'
import { workspaceApi } from './workspaceApi'

function createStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('DashboardPage', () => {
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

  it('shows the no-workspace empty state after the current user loads an empty list', async () => {
    const store = createStore()
    store.dispatch(setAccessToken({ accessToken: 'access-current', expiresIn: 300 }))
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)

    await store.dispatch(
      workspaceApi.endpoints.listWorkspaces.initiate(undefined, { subscribe: false }),
    ).unwrap()

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <MemoryRouter>
              <DashboardPage />
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    expect(container.textContent).toContain('Create your first workspace')
    expect(container.textContent).not.toContain('Loading workspaces')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not render the previous account workspace while the new account query is pending', async () => {
    const store = createStore()
    let resolveWorkspaceB: ((response: Response) => void) | undefined
    let workspaceBRequestStarted: (() => void) | undefined
    const workspaceBStarted = new Promise<void>((resolve) => {
      workspaceBRequestStarted = resolve
    })
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/auth/login') {
        const body = await request.clone().json() as { email: string }
        return jsonResponse({
          success: true,
          message: 'ok',
          data: {
            accessToken: body.email === 'a@example.com' ? 'access-a' : 'access-b',
            tokenType: 'Bearer',
            expiresIn: 3600,
            user: null,
          },
        })
      }
      if (path === '/api/workspaces') {
        if (request.headers.get('Authorization') === 'Bearer access-a') {
          return jsonResponse([{
            id: 'workspace-a',
            name: 'Workspace A',
            slug: 'workspace-a',
            ownerUserId: 'user-a',
            currentUserRole: 'OWNER',
            createdAt: '2026-12-05T00:00:00Z',
            updatedAt: '2026-12-05T00:00:00Z',
          }])
        }
        workspaceBRequestStarted?.()
        return new Promise<Response>((resolve) => {
          resolveWorkspaceB = resolve
        })
      }
      return jsonResponse([])
    })
    vi.stubGlobal('fetch', fetchMock)

    await store.dispatch(authApi.endpoints.login.initiate({
      email: 'a@example.com',
      password: 'StrongPass1',
    })).unwrap()
    await store.dispatch(
      workspaceApi.endpoints.listWorkspaces.initiate(undefined, { subscribe: false }),
    ).unwrap()

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <MemoryRouter initialEntries={['/dashboard']}>
              <Routes>
                <Route element={<DashboardShell />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })
    expect(container.textContent).toContain('Workspace A')

    await act(async () => {
      await store.dispatch(authApi.endpoints.login.initiate({
        email: 'b@example.com',
        password: 'StrongPass1',
      })).unwrap()
      await workspaceBStarted
    })

    expect(container.textContent).not.toContain('Workspace A')
    resolveWorkspaceB?.(jsonResponse([{
      id: 'workspace-b',
      name: 'Workspace B',
      slug: 'workspace-b',
      ownerUserId: 'user-b',
      currentUserRole: 'OWNER',
      createdAt: '2026-12-05T00:00:00Z',
      updatedAt: '2026-12-05T00:00:00Z',
    }]))
    for (let attempt = 0; attempt < 10 && !container.textContent?.includes('Workspace B'); attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    expect(container.textContent).toContain('Workspace B')
    expect(container.textContent).not.toContain('Workspace A')
  })
})
