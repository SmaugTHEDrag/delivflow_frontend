// @vitest-environment jsdom

import { configureStore } from '@reduxjs/toolkit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import { workspaceApi } from './workspaceApi'

function createStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
  store.dispatch(setAccessToken({ accessToken: 'test-token', expiresIn: 300 }))
  return store
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('workspace API integration', () => {
  it('creates a workspace using the backend request shape', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      id: 'workspace-1',
      name: 'Sunrise Studio',
      slug: 'sunrise-studio',
      ownerUserId: 'user-1',
      currentUserRole: 'OWNER',
      createdAt: '2026-12-05T00:00:00Z',
      updatedAt: '2026-12-05T00:00:00Z',
    }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await createStore().dispatch(workspaceApi.endpoints.createWorkspace.initiate({
      name: 'Sunrise Studio',
      slug: null,
    })).unwrap()

    const [input, init] = fetchMock.mock.calls[0] ?? []
    const request = input instanceof Request
      ? input
      : new Request(input as RequestInfo, init)
    expect(new URL(request.url).pathname).toBe('/api/workspaces')
    expect(request.method).toBe('POST')
    expect(await request.json()).toEqual({ name: 'Sunrise Studio', slug: null })
  })

  it('creates a project scoped to its workspace with the backend request shape', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      id: 'project-1',
      workspaceId: 'workspace-1',
      name: 'Website',
      description: null,
      status: 'ACTIVE',
      createdByUserId: 'user-1',
      createdAt: '2026-12-05T00:00:00Z',
      updatedAt: '2026-12-05T00:00:00Z',
    }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await createStore().dispatch(workspaceApi.endpoints.createProject.initiate({
      workspaceId: 'workspace-1',
      name: 'Website',
      description: null,
    })).unwrap()

    const [input, init] = fetchMock.mock.calls[0] ?? []
    const request = input instanceof Request
      ? input
      : new Request(input as RequestInfo, init)
    expect(new URL(request.url).pathname).toBe('/api/workspaces/workspace-1/projects')
    expect(request.method).toBe('POST')
    expect(await request.json()).toEqual({ name: 'Website', description: null })
  })

  it('creates a project template with workspace-scoped request shape', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      id: 'template-1',
      workspaceId: 'workspace-1',
      name: 'Website',
      description: 'Reusable setup',
      defaultProjectName: 'Website',
      defaultProjectDescription: 'Launch',
      createdByUserId: 'user-1',
      createdAt: '2026-12-13T00:00:00Z',
      updatedAt: '2026-12-13T00:00:00Z',
    }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await createStore().dispatch(workspaceApi.endpoints.createProjectTemplate.initiate({
      workspaceId: 'workspace-1',
      changes: {
        name: 'Website',
        description: 'Reusable setup',
        defaultProjectName: 'Website',
        defaultProjectDescription: 'Launch',
      },
    })).unwrap()

    const [input, init] = fetchMock.mock.calls[0] ?? []
    const request = input instanceof Request
      ? input
      : new Request(input as RequestInfo, init)
    expect(new URL(request.url).pathname)
      .toBe('/api/workspaces/workspace-1/project-templates')
    expect(request.method).toBe('POST')
    expect(await request.json()).toEqual({
      name: 'Website',
      description: 'Reusable setup',
      defaultProjectName: 'Website',
      defaultProjectDescription: 'Launch',
    })
  })

  it('creates a project from a template with explicit overrides', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      id: 'project-1',
      workspaceId: 'workspace-1',
      name: 'Northwind',
      description: null,
      status: 'ACTIVE',
      createdByUserId: 'user-1',
      createdAt: '2026-12-13T00:00:00Z',
      updatedAt: '2026-12-13T00:00:00Z',
      totalSubmittedDeliverables: 0,
      approvedDeliverables: 0,
      inReviewDeliverables: 0,
      changesRequestedDeliverables: 0,
      progressPercentage: 0,
    }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await createStore().dispatch(workspaceApi.endpoints.createProjectFromTemplate.initiate({
      workspaceId: 'workspace-1',
      templateId: 'template-1',
      changes: { name: 'Northwind', description: null },
    })).unwrap()

    const [input, init] = fetchMock.mock.calls[0] ?? []
    const request = input instanceof Request
      ? input
      : new Request(input as RequestInfo, init)
    expect(new URL(request.url).pathname)
      .toBe('/api/workspaces/workspace-1/project-templates/template-1/projects')
    expect(request.method).toBe('POST')
    expect(await request.json()).toEqual({ name: 'Northwind', description: null })
  })
})
