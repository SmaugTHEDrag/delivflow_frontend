// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseApi } from '@/services/api/baseApi'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import InvoicePdfDownloadButton, { invoicePdfFilename } from './InvoicePdfDownloadButton'

function createStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  })
  store.dispatch(setAccessToken({ accessToken: 'test-token', expiresIn: 300 }))
  return store
}

describe('InvoicePdfDownloadButton', () => {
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
    vi.restoreAllMocks()
  })

  it('downloads an issued invoice with a safe filename and cleans up the object URL', async () => {
    const createObjectUrl = vi.fn(() => 'blob:invoice-pdf')
    const revokeObjectUrl = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrl,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectUrl,
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () =>
      new Response(new Blob(['%PDF-1.7']), {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      })))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={createStore()}>
            <InvoicePdfDownloadButton
              workspaceId="workspace-1"
              projectId="project-1"
              invoiceId="invoice-1"
              invoiceNumber="INV/2026 000001"
              invoiceStatus="ISSUED"
            />
          </Provider>
        </StrictMode>,
      )
    })

    await act(async () => {
      container.querySelector('button')?.click()
      await vi.waitFor(() => {
        expect(createObjectUrl).toHaveBeenCalledOnce()
      })
    })

    expect(createObjectUrl).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:invoice-pdf')
    expect(invoicePdfFilename('INV/2026 000001')).toBe('INV-2026-000001.pdf')
  })

  it('shows retryable error feedback when the download fails', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ message: 'PDF unavailable' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })))

    await act(async () => {
      root.render(
        <Provider store={createStore()}>
          <InvoicePdfDownloadButton
            workspaceId="workspace-1"
            projectId="project-1"
            invoiceId="invoice-1"
            invoiceNumber="INV-2026-000001"
            invoiceStatus="ISSUED"
          />
        </Provider>,
      )
    })

    await act(async () => {
      container.querySelector('button')?.click()
      await vi.waitFor(() => {
        expect(container.textContent).toContain('Try again')
        expect(container.textContent).toContain('could not be downloaded')
      })
    })
  })

  it('shows a loading state while the PDF is generated', async () => {
    let resolveResponse!: (response: Response) => void
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() =>
      new Promise<Response>((resolve) => {
        resolveResponse = resolve
      })))

    await act(async () => {
      root.render(
        <Provider store={createStore()}>
          <InvoicePdfDownloadButton
            workspaceId="workspace-1"
            projectId="project-1"
            invoiceId="invoice-1"
            invoiceNumber="INV-2026-000001"
            invoiceStatus="ISSUED"
          />
        </Provider>,
      )
    })

    await act(async () => {
      container.querySelector('button')?.click()
      await vi.waitFor(() => {
        expect(container.textContent).toContain('Generating PDF...')
      })
    })

    await act(async () => {
      resolveResponse(new Response(JSON.stringify({ message: 'PDF unavailable' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }))
      await vi.waitFor(() => {
        expect(container.textContent).toContain('Try again')
      })
    })
  })

  it('does not render for draft or cancelled invoices', async () => {
    await act(async () => {
      root.render(
        <Provider store={createStore()}>
          <InvoicePdfDownloadButton
            workspaceId="workspace-1"
            projectId="project-1"
            invoiceId="invoice-1"
            invoiceNumber="INV-2026-000001"
            invoiceStatus="DRAFT"
          />
        </Provider>,
      )
    })

    expect(container.querySelector('button')).toBeNull()
  })
})
