// @vitest-environment jsdom

import { configureStore } from '@reduxjs/toolkit'
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseApi } from '@/services/api/baseApi'
import authReducer, { setAccessToken } from '@/features/auth/authSlice'
import DashboardShell from './DashboardShell'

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

describe('DashboardShell profile menu', () => {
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

  it('uses the authenticated profile, initials fallback, and profile route without moving sign out', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      return new URL(request.url).pathname === '/api/me'
        ? jsonResponse({
            sub: 'subject-1',
            username: 'alex',
            email: 'alex@example.com',
            emailVerified: true,
            name: 'Ignored response name',
            firstName: 'Alex',
            lastName: 'Example',
            avatarUrl: null,
          })
        : jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={createStore()}>
            <MemoryRouter>
              <DashboardShell />
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })
    for (let attempt = 0; attempt < 10 && !container.textContent?.includes('alex@example.com'); attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    const profileMenu = Array.from(container.querySelectorAll('details')).find((details) =>
      details.querySelector('summary[aria-label="Open user profile menu"]'),
    )
    expect(profileMenu?.textContent).toContain('Alex Example')
    expect(profileMenu?.textContent).toContain('alex@example.com')
    expect(profileMenu?.textContent).toContain('Username: alex')
    expect(profileMenu?.textContent).not.toContain('@alex')
    expect(profileMenu?.textContent).toContain('My Profile')
    expect(profileMenu?.querySelector('a')?.getAttribute('href')).toBe('/profile')
    expect(profileMenu?.textContent).not.toContain('Account Settings')
    expect(profileMenu?.textContent).not.toContain('Sign out')
    expect(profileMenu?.textContent).toContain('AE')
    expect(container.textContent).toContain('Sign out')
    const appLogo = container.querySelector('aside img[src="/logo_in_UI.webp"]')
    expect(appLogo).not.toBeNull()
    expect(appLogo?.classList.contains('object-contain')).toBe(true)
  })

  it('shows the avatar image when the authenticated profile has an avatar URL', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      return new URL(request.url).pathname === '/api/me'
        ? jsonResponse({
            sub: 'subject-2',
            username: 'sam',
            email: 'sam@example.com',
            emailVerified: true,
            name: 'Sam User',
            firstName: 'Sam',
            lastName: 'User',
            avatarUrl: 'https://example.com/avatar.png',
          })
        : jsonResponse([])
    }))

    await act(async () => {
      root.render(
        <Provider store={createStore()}>
          <MemoryRouter>
            <DashboardShell />
          </MemoryRouter>
        </Provider>,
      )
    })
    for (let attempt = 0; attempt < 10 && !container.querySelector('img[src="https://example.com/avatar.png"]'); attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    expect(container.querySelector('img[src="https://example.com/avatar.png"]')?.getAttribute('src'))
      .toBe('https://example.com/avatar.png')
  })
})
