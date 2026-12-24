// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import InvoiceDetailsPage from './InvoiceDetailsPage'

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

describe('InvoiceDetailsPage client view', () => {
  let root: Root
  let container: HTMLDivElement
  let requests: Request[]

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    requests = []
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  it('renders VND details and payment history without mutation controls', async () => {
    const store = createStore()
    store.dispatch(setAccessToken({ accessToken: 'client-token', expiresIn: 300 }))
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      requests.push(request)
      const path = new URL(request.url).pathname
      if (path === '/api/me') {
        return jsonResponse({
          sub: 'subject-client',
          username: 'client',
          email: 'client@example.com',
          emailVerified: true,
          firstName: 'Client',
          lastName: 'User',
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
      if (path === '/api/workspaces/workspace-1/projects/project-1/invoices/invoice-1') {
        return jsonResponse({
          id: 'invoice-1',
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
          items: [{
            id: 'item-1',
            name: 'Website design',
            description: 'Responsive design',
            quantity: 1,
            unitPrice: 1250000,
            lineTotal: 1250000,
            sortOrder: 0,
          }],
          subtotal: 1250000,
          total: 1250000,
          amountPaid: 250000,
          outstandingBalance: 1000000,
          paymentStatus: 'PARTIALLY_PAID',
          currencyCode: 'VND',
        })
      }
      if (path === '/api/workspaces/workspace-1/projects/project-1/invoices/invoice-1/payments') {
        return jsonResponse({
          summary: {
            amountPaid: 250000,
            outstandingBalance: 1000000,
            paymentStatus: 'PARTIALLY_PAID',
          },
          payments: [{
            id: 'payment-1',
            invoiceId: 'invoice-1',
            amount: 250000,
            paymentDate: '2026-12-15',
            paymentMethod: 'BANK_TRANSFER',
            referenceNumber: 'TX-100',
            note: null,
            createdByUserId: null,
            createdByName: null,
            createdAt: null,
            reversedAt: null,
            reversedByUserId: null,
            reversedByName: null,
            reversalReason: null,
          }],
        })
      }
      return jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <MemoryRouter initialEntries={[
              '/workspaces/workspace-1/projects/project-1/invoices/invoice-1',
            ]}>
              <Routes>
                <Route
                  path="/workspaces/:workspaceId/projects/:projectId/invoices/:invoiceId"
                  element={<InvoiceDetailsPage />}
                />
              </Routes>
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    for (let attempt = 0; attempt < 30; attempt += 1) {
      if (container.textContent?.includes('TX-100')) break
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    }

    expect(container.textContent).toContain('Website design')
    expect(container.textContent).toContain('1.250.000 ₫')
    expect(container.textContent).toContain('Paid')
    expect(container.textContent).toContain('250.000 ₫')
    expect(container.textContent).toContain('Outstanding balance')
    expect(container.textContent).toContain('1.000.000 ₫')
    expect(container.textContent).toContain('TX-100')
    expect(container.textContent).not.toContain('Record Payment')
    expect(container.textContent).not.toContain('Cancel Invoice')
    expect(container.textContent).not.toContain('Edit Invoice')
    expect(container.textContent).not.toContain('Reverse')
    expect(requests.every((request) => request.method === 'GET')).toBe(true)
  })
})
