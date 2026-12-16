// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import InvoicesPage from './InvoicesPage'
import { invoiceStatusPresentation } from './invoiceTypes'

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

describe('InvoicesPage', () => {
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

  it('renders invoice list and owner create action', async () => {
    const store = createStore()
    store.dispatch(setAccessToken({ accessToken: 'test-token', expiresIn: 300 }))
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo)
      const path = new URL(request.url).pathname
      if (path === '/api/me') {
        return jsonResponse({
          sub: 'subject-owner',
          username: 'owner',
          email: 'owner@example.com',
          emailVerified: true,
          name: 'Owner',
          firstName: 'Owner',
          lastName: 'User',
          avatarUrl: null,
        })
      }
      if (path === '/api/workspaces/workspace-1') {
        return jsonResponse({
          id: 'workspace-1',
          name: 'Acme',
          slug: 'acme',
          ownerUserId: 'owner-1',
          currentUserRole: 'OWNER',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
        })
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1') {
        return jsonResponse({
          id: 'project-1',
          workspaceId: 'workspace-1',
          name: 'Website',
          description: null,
          status: 'ACTIVE',
          createdByUserId: 'owner-1',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
          totalSubmittedDeliverables: 0,
          approvedDeliverables: 0,
          inReviewDeliverables: 0,
          changesRequestedDeliverables: 0,
          progressPercentage: 0,
        })
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1/members') {
        return jsonResponse([{
          userId: 'client-1',
          fullName: 'Client User',
          email: 'client@example.com',
          role: 'CLIENT',
          avatarUrl: null,
          keycloakId: 'subject-client',
        }])
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1/invoices') {
        return jsonResponse([{
          id: 'invoice-1',
          workspaceId: 'workspace-1',
          projectId: 'project-1',
          clientUserId: 'client-1',
          invoiceNumber: null,
          status: 'DRAFT',
          issueDate: null,
          dueDate: '2026-12-20',
          description: 'Website launch',
          workspaceName: 'Acme',
          projectName: 'Website',
          clientName: 'Client User',
          clientEmail: 'client@example.com',
          createdByUserId: 'owner-1',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
          issuedAt: null,
          voidedAt: null,
          voidReason: null,
          items: [],
          subtotal: '0.00',
          total: '0.00',
          currencyCode: 'USD',
        }, {
          id: 'invoice-2',
          workspaceId: 'workspace-1',
          projectId: 'project-1',
          clientUserId: 'client-1',
          invoiceNumber: 'INV-2026-000001',
          status: 'ISSUED',
          issueDate: '2026-12-13',
          dueDate: '2026-12-20',
          description: 'Issued invoice',
          workspaceName: 'Acme',
          projectName: 'Website',
          clientName: 'Client User',
          clientEmail: 'client@example.com',
          createdByUserId: 'owner-1',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
          issuedAt: '2026-12-13T00:00:00Z',
          voidedAt: null,
          voidReason: null,
          items: [],
          subtotal: 100,
          total: 100,
          amountPaid: 25,
          outstandingBalance: 75,
          paymentStatus: 'PARTIALLY_PAID',
          currencyCode: 'USD',
        }, {
          id: 'invoice-3',
          workspaceId: 'workspace-1',
          projectId: 'project-1',
          clientUserId: 'client-1',
          invoiceNumber: 'INV-2026-000002',
          status: 'VOID',
          issueDate: '2026-12-13',
          dueDate: '2026-12-20',
          description: 'Cancelled invoice',
          workspaceName: 'Acme',
          projectName: 'Website',
          clientName: 'Client User',
          clientEmail: 'client@example.com',
          createdByUserId: 'owner-1',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
          issuedAt: '2026-12-13T00:00:00Z',
          voidedAt: '2026-12-13T00:00:00Z',
          voidReason: 'Duplicate',
          items: [],
          subtotal: 100,
          total: 100,
          amountPaid: 100,
          outstandingBalance: 0,
          paymentStatus: 'PAID',
          currencyCode: 'USD',
        }])
      }
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <MemoryRouter initialEntries={['/workspaces/workspace-1/projects/project-1/invoices']}>
              <Routes>
                <Route
                  path="/workspaces/:workspaceId/projects/:projectId/invoices"
                  element={<InvoicesPage />}
                />
              </Routes>
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    for (let attempt = 0; attempt < 20; attempt += 1) {
      if (container.textContent?.includes('Draft — not numbered')) break
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    }

    expect(container.textContent).toContain('Draft — not numbered')
    expect(container.textContent).toContain('Client User')
    expect(container.textContent).toContain('Create Invoice')
    expect(container.textContent).toContain('Draft')
    expect(container.textContent).toContain('Issued')
    expect(container.textContent).toContain('Cancelled')
    expect(container.textContent).toContain('Total 100,00 US$')
    expect(container.textContent).toContain('Paid 25,00 US$')
    expect(container.textContent).toContain('Outstanding 75,00 US$')
    expect(container.textContent).not.toContain('>VOID<')
    expect(container.textContent).toContain('View Invoice')
    expect(container.querySelectorAll('[role="tooltip"]')).toHaveLength(3)
    expect(container.textContent).toContain(invoiceStatusPresentation.DRAFT.tooltip)
    expect(container.textContent).toContain(invoiceStatusPresentation.ISSUED.tooltip)
    expect(container.textContent).toContain(invoiceStatusPresentation.VOID.tooltip)
    expect(invoiceStatusPresentation.DRAFT.tooltip).toBe(
      'This invoice is still a draft. You can edit it before issuing.',
    )
    expect(invoiceStatusPresentation.ISSUED.tooltip).toContain('It has not necessarily been paid.')
    expect(invoiceStatusPresentation.VOID.label).toBe('Cancelled')
  })

  it('shows clients a read-only issued-invoice list in VND', async () => {
    const store = createStore()
    store.dispatch(setAccessToken({ accessToken: 'client-token', expiresIn: 300 }))
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo)
      const path = new URL(request.url).pathname
      if (path === '/api/me') {
        return jsonResponse({
          sub: 'subject-client',
          username: 'client',
          email: 'client@example.com',
          emailVerified: true,
          name: 'Client User',
          firstName: 'Client',
          lastName: 'User',
          avatarUrl: null,
        })
      }
      if (path === '/api/workspaces/workspace-1') {
        return jsonResponse({ id: 'workspace-1', name: 'Acme', currentUserRole: 'MEMBER' })
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1') {
        return jsonResponse({ id: 'project-1', name: 'Website', status: 'ACTIVE' })
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1/members') {
        return jsonResponse([{
          userId: 'client-1',
          fullName: 'Client User',
          email: 'client@example.com',
          role: 'CLIENT',
          keycloakId: 'subject-client',
        }])
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1/invoices') {
        return jsonResponse([{
          id: 'invoice-vnd',
          workspaceId: 'workspace-1',
          projectId: 'project-1',
          clientUserId: 'client-1',
          invoiceNumber: 'INV-2026-000001',
          status: 'ISSUED',
          issueDate: '2026-12-13',
          dueDate: '2026-12-20',
          description: 'Website launch',
          workspaceName: 'Acme',
          projectName: 'Website',
          clientName: 'Client User',
          clientEmail: 'client@example.com',
          createdByUserId: null,
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
          issuedAt: '2026-12-13T00:00:00Z',
          voidedAt: null,
          voidReason: null,
          items: [],
          subtotal: 1250000,
          total: 1250000,
          amountPaid: 250000,
          outstandingBalance: 1000000,
          paymentStatus: 'PARTIALLY_PAID',
          currencyCode: 'VND',
        }])
      }
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <MemoryRouter initialEntries={['/workspaces/workspace-1/projects/project-1/invoices']}>
              <Routes>
                <Route
                  path="/workspaces/:workspaceId/projects/:projectId/invoices"
                  element={<InvoicesPage />}
                />
              </Routes>
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    for (let attempt = 0; attempt < 20; attempt += 1) {
      if (container.textContent?.includes('INV-2026-000001')) break
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    }

    expect(container.textContent).toContain('View issued invoices for this project.')
    expect(container.textContent).toContain('1.250.000 ₫')
    expect(container.textContent).toContain('Paid 250.000 ₫')
    expect(container.textContent).toContain('Outstanding 1.000.000 ₫')
    expect(container.textContent).not.toContain('Create Invoice')
    expect(container.querySelector('select')).toBeNull()
  })
})
