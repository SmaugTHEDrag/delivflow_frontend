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
    const pdfContent = '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n'
    const pdfBytes = new TextEncoder().encode(pdfContent)
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invoice-pdf')
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

    let clickedHref = ''
    let clickedDownload = ''
    let wasConnectedOnClick = false
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clickedHref = this.getAttribute('href') ?? ''
      clickedDownload = this.download
      wasConnectedOnClick = this.isConnected
    })

    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(pdfBytes, {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      }))
    vi.stubGlobal('fetch', fetchMock)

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
        expect(revokeObjectUrl).toHaveBeenCalledWith('blob:invoice-pdf')
      })
    })

    expect(fetchMock).toHaveBeenCalledOnce()
    const [input, init] = fetchMock.mock.calls[0] ?? []
    const request = input instanceof Request ? input : new Request(input as RequestInfo, init)
    expect(request.method).toBe('GET')
    expect(new URL(request.url).pathname).toBe(
      '/api/workspaces/workspace-1/projects/project-1/invoices/invoice-1/pdf',
    )

    expect(createObjectUrl).toHaveBeenCalledOnce()
    const [downloadedBlob] = createObjectUrl.mock.calls[0] ?? []
    expect(downloadedBlob).toBeDefined()
    expect((downloadedBlob as Blob).type).toBe('application/pdf')
    expect((downloadedBlob as Blob).size).toBe(pdfBytes.byteLength)
    await expect((downloadedBlob as Blob).text()).resolves.toBe(pdfContent)

    expect(click).toHaveBeenCalledOnce()
    expect(wasConnectedOnClick).toBe(true)
    expect(clickedHref).toBe('blob:invoice-pdf')
    expect(clickedDownload).toBe('INV-2026-000001.pdf')
    expect(document.body.querySelector('a')).toBeNull()

    expect(revokeObjectUrl).toHaveBeenCalledOnce()
    expect(click.mock.invocationCallOrder[0]).toBeLessThan(
      revokeObjectUrl.mock.invocationCallOrder[0] ?? 0,
    )
    expect(invoicePdfFilename('INV/2026 000001')).toBe('INV-2026-000001.pdf')
    expect(invoicePdfFilename(null)).toBe('invoice.pdf')
    expect(invoicePdfFilename(' ../..// ')).toBe('invoice.pdf')
  })

  it('shows retryable error feedback when the download fails', async () => {
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invoice-pdf')
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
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

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'The invoice PDF could not be downloaded. Please try again.',
    )
    expect(createObjectUrl).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
  })

  it('blocks download when the backend rejects an unauthorized request', async () => {
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invoice-pdf')
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ message: 'Forbidden' }), {
        status: 403,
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
        expect(container.querySelector('[role="alert"]')?.textContent).toContain(
          'could not be downloaded',
        )
      })
    })

    expect(createObjectUrl).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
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
    expect(container.querySelector('button')?.disabled).toBe(true)

    await act(async () => {
      resolveResponse(new Response(JSON.stringify({ message: 'PDF unavailable' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }))
      await vi.waitFor(() => {
        expect(container.textContent).toContain('Try again')
      })
    })
    expect(container.querySelector('button')?.disabled).toBe(false)
  })

  it.each(['DRAFT', 'VOID'] as const)(
    'does not render for %s invoices',
    async (invoiceStatus) => {
      const fetchMock = vi.fn<typeof fetch>()
      vi.stubGlobal('fetch', fetchMock)

      await act(async () => {
        root.render(
          <Provider store={createStore()}>
            <InvoicePdfDownloadButton
              workspaceId="workspace-1"
              projectId="project-1"
              invoiceId="invoice-1"
              invoiceNumber="INV-2026-000001"
              invoiceStatus={invoiceStatus}
            />
          </Provider>,
        )
      })

      expect(container.querySelector('button')).toBeNull()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )
})
