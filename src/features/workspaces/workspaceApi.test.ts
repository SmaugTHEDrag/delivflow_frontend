// @vitest-environment jsdom

import { configureStore } from '@reduxjs/toolkit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import { workspaceApi } from './workspaceApi'
import { deliverableApi } from './deliverableApi'
import { invoiceApi } from './invoiceApi'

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
  it('creates and lists workspace invitations with secure backend request shapes', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      if (request.method === 'POST') {
        return jsonResponse({
          id: 'invitation-1',
          email: 'member@example.com',
          role: 'MEMBER',
          status: 'PENDING',
          expiresAt: '2026-12-26T00:00:00Z',
          createdAt: '2026-12-19T00:00:00Z',
        }, 201)
      }
      return jsonResponse([])
    })
    vi.stubGlobal('fetch', fetchMock)
    const store = createStore()

    const created = await store.dispatch(workspaceApi.endpoints.createWorkspaceInvitation.initiate({
      workspaceId: 'workspace-1',
      changes: { email: 'member@example.com', role: 'MEMBER' },
    })).unwrap()
    expect('invitationToken' in created).toBe(false)
    await store.dispatch(workspaceApi.endpoints.listWorkspaceInvitations.initiate('workspace-1')).unwrap()

    const postRequest = fetchMock.mock.calls
      .map(([input, init]) => input instanceof Request ? input : new Request(input as RequestInfo, init))[0]
    expect(new URL(postRequest.url).pathname).toBe('/api/workspaces/workspace-1/invitations')
    expect(postRequest.method).toBe('POST')
    expect(await postRequest.json()).toEqual({ email: 'member@example.com', role: 'MEMBER' })
  })

  it('sends bounded pagination parameters for deliverables, activity, notifications, invoices and payments', async () => {
    const requestedUrls: string[] = []
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      requestedUrls.push(request.url)
      if (request.url.includes('/payments')) {
        return jsonResponse({
          summary: { amountPaid: '0.00', outstandingBalance: '0.00', paymentStatus: 'UNPAID' },
          payments: [],
        })
      }
      return jsonResponse([])
    }))
    const store = createStore()

    await store.dispatch(deliverableApi.endpoints.listDeliverables.initiate({
      workspaceId: 'ws-1', projectId: 'proj-1', page: 1, size: 250,
    })).unwrap()
    await store.dispatch(deliverableApi.endpoints.listProjectActivity.initiate({
      workspaceId: 'ws-1', projectId: 'proj-1',
    })).unwrap()
    await store.dispatch(deliverableApi.endpoints.listNotifications.initiate()).unwrap()
    await store.dispatch(invoiceApi.endpoints.listInvoices.initiate({
      workspaceId: 'ws-1', projectId: 'proj-1', page: 2, size: 25,
    })).unwrap()
    await store.dispatch(invoiceApi.endpoints.listInvoicePayments.initiate({
      workspaceId: 'ws-1', projectId: 'proj-1', invoiceId: 'inv-1',
    })).unwrap()

    expect(requestedUrls[0]).toContain('/deliverables?page=1&size=100')
    expect(requestedUrls[1]).toContain('/activity?page=0&size=50')
    expect(requestedUrls[2]).toContain('/api/notifications?page=0&size=50')
    expect(requestedUrls[3]).toContain('/invoices?page=2&size=25')
    expect(requestedUrls[4]).toContain('/payments?page=0&size=50')
  })

  it('fetches deliverable insights and workspace activity', async () => {
    const store = createStore()
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      if (request.url.endsWith('/deliverable-insights')) {
        return jsonResponse({
          totalDeliverables: 10,
          draftDeliverables: 2,
          inReviewDeliverables: 3,
          changesRequestedDeliverables: 1,
          approvedDeliverables: 4,
          archivedDeliverables: 0,
          pendingClientReviews: 3,
        })
      }
      if (request.url.endsWith('/activity')) return jsonResponse([])
      return jsonResponse([])
    })
    vi.stubGlobal('fetch', fetchMock)

    const insights = await store.dispatch(
      deliverableApi.endpoints.getWorkspaceDeliverableInsights.initiate('workspace-1'),
    ).unwrap()
    await store.dispatch(
      deliverableApi.endpoints.listWorkspaceActivity.initiate('workspace-1'),
    ).unwrap()

    expect(insights.totalDeliverables).toBe(10)
    expect(insights.pendingClientReviews).toBe(3)
    expect(fetchMock.mock.calls.some(([input]) => {
      const requestUrl = input instanceof Request ? input.url : String(input)
      return new URL(requestUrl).pathname === '/api/workspaces/workspace-1/activity'
    })).toBe(true)
  })

  it('fetches financial insights for an authorized workspace role', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      totalInvoiced: '1000000.00',
      totalPaid: '400000.00',
      outstandingBalance: '600000.00',
      unpaidInvoiceCount: 0,
      partiallyPaidInvoiceCount: 1,
      paidInvoiceCount: 0,
      overdueInvoiceCount: 1,
      currencyCode: 'VND',
      mixedCurrencies: false,
      excludedCurrencyCodes: [],
    }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await createStore().dispatch(
      invoiceApi.endpoints.getWorkspaceFinancialInsights.initiate('workspace-1'),
    ).unwrap()

    expect(result.outstandingBalance).toBe('600000.00')
    expect(result.currencyCode).toBe('VND')
  })

  it('fetches workspace project statistics with workspace scope', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({
      totalProjects: 10,
      activeProjects: 3,
      completedProjects: 2,
      onHoldProjects: 1,
      archivedProjects: 4,
    }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await createStore().dispatch(
      workspaceApi.endpoints.getWorkspaceStatistics.initiate('workspace-1'),
    ).unwrap()

    expect(result).toEqual({
      totalProjects: 10,
      activeProjects: 3,
      completedProjects: 2,
      onHoldProjects: 1,
      archivedProjects: 4,
    })
    const [input, init] = fetchMock.mock.calls[0] ?? []
    const request = input instanceof Request
      ? input
      : new Request(input as RequestInfo, init)
    expect(new URL(request.url).pathname)
      .toBe('/api/workspaces/workspace-1/statistics')
    expect(request.method).toBe('GET')
  })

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

  it('gets and updates notification preferences', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      if (request.method === 'PATCH') {
        return jsonResponse({
          projectActivity: false,
          deliverableUpdates: true,
          clientReviews: true,
          invoiceUpdates: false,
          workspaceActivity: true,
        })
      }
      return jsonResponse({
        projectActivity: true,
        deliverableUpdates: true,
        clientReviews: true,
        invoiceUpdates: true,
        workspaceActivity: true,
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const store = createStore()

    await store.dispatch(deliverableApi.endpoints.getNotificationPreferences.initiate()).unwrap()
    await store.dispatch(deliverableApi.endpoints.updateNotificationPreferences.initiate({
      projectActivity: false,
      invoiceUpdates: false,
    })).unwrap()

    const patchCall = fetchMock.mock.calls.find(([input, init]) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
      return request.method === 'PATCH'
    })
    expect(patchCall).toBeTruthy()
    const [input, init] = patchCall ?? []
    const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
    expect(new URL(request.url).pathname).toBe('/api/notification-preferences')
    expect(await request.json()).toEqual({ projectActivity: false, invoiceUpdates: false })
  })
})
