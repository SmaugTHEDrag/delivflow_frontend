// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import CreateProjectDialog from './CreateProjectDialog'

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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('CreateProjectDialog', () => {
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

  it('prefills template defaults and submits project overrides', async () => {
    const store = createStore()
    store.dispatch(setAccessToken({ accessToken: 'test-token', expiresIn: 300 }))
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/workspaces/workspace-1/project-templates') {
        return jsonResponse([{
          id: 'template-1',
          workspaceId: 'workspace-1',
          name: 'Website',
          description: 'Reusable setup',
          defaultProjectName: 'Website',
          defaultProjectDescription: 'Launch',
          createdByUserId: 'user-1',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
        }])
      }
      if (path === '/api/workspaces/workspace-1/project-templates/template-1/projects') {
        return jsonResponse({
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
        }, 201)
      }
      return jsonResponse([])
    })
    vi.stubGlobal('fetch', fetchMock)
    const onCreated = vi.fn()

    await act(async () => {
      root.render(
        <Provider store={store}>
          <CreateProjectDialog
            workspaceId="workspace-1"
            open
            initialTemplateId="template-1"
            onClose={() => undefined}
            onCreated={onCreated}
          />
        </Provider>,
      )
    })
    for (let attempt = 0; attempt < 10 && !(container.querySelector('input') as HTMLInputElement)?.value; attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    const nameInput = container.querySelector('input') as HTMLInputElement
    const descriptionInput = container.querySelector('textarea') as HTMLTextAreaElement
    expect(nameInput.value).toBe('Website')
    expect(descriptionInput.value).toBe('Launch')

    await act(async () => {
      const setInputValue = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set
      const setTextareaValue = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value',
      )?.set
      setInputValue?.call(nameInput, 'Northwind')
      nameInput.dispatchEvent(new Event('input', { bubbles: true }))
      setTextareaValue?.call(descriptionInput, '')
      descriptionInput.dispatchEvent(new Event('input', { bubbles: true }))
      const submit = Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Create project')
      submit?.click()
    })

    const templateRequest = fetchMock.mock.calls
      .map(([input, init]) => input instanceof Request
        ? input
        : new Request(input as RequestInfo, init))
      .find((request) => new URL(request.url).pathname
        === '/api/workspaces/workspace-1/project-templates/template-1/projects')
    expect(templateRequest).toBeDefined()
    expect(await templateRequest?.json()).toEqual({
      name: 'Northwind',
      description: null,
    })
    expect(onCreated).toHaveBeenCalledTimes(1)
  })
})
