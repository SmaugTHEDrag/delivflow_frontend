// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GoogleLoginCallbackPage from './GoogleLoginCallbackPage'
import authReducer from '@/features/auth/authSlice'
import { googleLoginStorageKeys } from '@/features/auth/googleLogin'
import { baseApi } from '@/services/api/baseApi'

const codeVerifier = 'a'.repeat(43)
const nonce = 'nonce-value-123456'
const callbackState = 'oauth-state-value'

const csrfPayload = {
  token: 'csrf-google-token',
  headerName: 'X-CSRF-TOKEN',
}

const googleProfile = {
  sub: 'kc-google-sub-1',
  username: 'google.user@gmail.com',
  email: 'google.user@gmail.com',
  emailVerified: true,
  name: 'Google User',
  firstName: 'Google',
  lastName: 'User',
  avatarUrl: null,
}

function tokenResponse(token: string) {
  return {
    success: true,
    message: 'Login successful',
    data: {
      accessToken: token,
      tokenType: 'Bearer',
      expiresIn: 300,
      user: null,
    },
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function createTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  })
}

function toRequest(input: RequestInfo | URL, init?: RequestInit) {
  return input instanceof Request ? input : new Request(input, init)
}

function LocationProbe() {
  const { pathname, search } = useLocation()
  return <output data-testid="location">{`${pathname}${search}`}</output>
}

let root: Root
let container: HTMLDivElement
let store: ReturnType<typeof createTestStore>
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  store = createTestStore()
  sessionStorage.clear()
  localStorage.clear()
  fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({}))
  vi.stubGlobal('fetch', fetchMock)
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  sessionStorage.clear()
  localStorage.clear()
  vi.unstubAllGlobals()
})

function seedOAuthStorage(state = callbackState) {
  sessionStorage.setItem(googleLoginStorageKeys.state, state)
  sessionStorage.setItem(googleLoginStorageKeys.nonce, nonce)
  sessionStorage.setItem(googleLoginStorageKeys.verifier, codeVerifier)
}

async function renderCallback(
  initialEntry = `/auth/google/callback?code=auth-code-1&state=${callbackState}`,
  strictMode = false,
) {
  const tree = (
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/auth/google/callback" element={<GoogleLoginCallbackPage />} />
          <Route path="/dashboard" element={<main>Dashboard</main>} />
          <Route path="/login" element={<main>Login</main>} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </Provider>
  )

  await act(async () => {
    root.render(strictMode ? <StrictMode>{tree}</StrictMode> : tree)
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
}

describe('GoogleLoginCallbackPage', () => {
  it('completes first-time Google login, bootstraps CSRF, loads /api/me, and redirects to dashboard', async () => {
    seedOAuthStorage()
    fetchMock.mockImplementation(async (input, init) => {
      const path = new URL(toRequest(input, init).url).pathname
      if (path === '/api/auth/google/exchange') return jsonResponse(tokenResponse('google-access-1'))
      if (path === '/api/auth/csrf') return jsonResponse(csrfPayload)
      if (path === '/api/me') return jsonResponse(googleProfile)
      return jsonResponse({})
    })

    await renderCallback()

    const paths = fetchMock.mock.calls.map(([input, init]) => new URL(toRequest(input, init).url).pathname)
    expect(paths).toEqual(['/api/auth/google/exchange', '/api/auth/csrf', '/api/me'])
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/dashboard')
    expect(store.getState().auth).toMatchObject({
      accessToken: 'google-access-1',
      status: 'authenticated',
      csrf: csrfPayload,
    })
    expect(sessionStorage.getItem(googleLoginStorageKeys.state)).toBeNull()
    expect(sessionStorage.getItem(googleLoginStorageKeys.nonce)).toBeNull()
    expect(sessionStorage.getItem(googleLoginStorageKeys.verifier)).toBeNull()
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('completes returning Google login and includes X-CSRF-TOKEN on subsequent refresh', async () => {
    const protectedApi = baseApi.injectEndpoints({
      endpoints: (build) => ({
        googleReturningProbe: build.query<{ ok: boolean }, void>({
          query: () => '/api/test/google-returning-probe',
        }),
      }),
    })

    seedOAuthStorage()
    let probeCalls = 0
    fetchMock.mockImplementation(async (input, init) => {
      const request = toRequest(input, init)
      const path = new URL(request.url).pathname
      if (path === '/api/auth/google/exchange') return jsonResponse(tokenResponse('returning-access-1'))
      if (path === '/api/auth/csrf') return jsonResponse(csrfPayload)
      if (path === '/api/me') return jsonResponse(googleProfile)
      if (path === '/api/auth/refresh') {
        expect(request.headers.get('X-CSRF-TOKEN')).toBe(csrfPayload.token)
        expect(request.credentials).toBe('include')
        return jsonResponse(tokenResponse('returning-access-2'))
      }
      if (path === '/api/test/google-returning-probe') {
        probeCalls += 1
        return probeCalls === 1
          ? jsonResponse({ message: 'expired' }, 401)
          : jsonResponse({ ok: true })
      }
      return jsonResponse({})
    })

    await renderCallback(`/auth/google/callback?code=returning-code&state=${callbackState}`)

    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/dashboard')
    expect(store.getState().auth.csrf).toEqual(csrfPayload)

    const result = await store
      .dispatch(protectedApi.endpoints.googleReturningProbe.initiate(undefined, { subscribe: false }))
      .unwrap()
    expect(result).toEqual({ ok: true })
    expect(store.getState().auth.accessToken).toBe('returning-access-2')
  })

  it('preserves authentication state on transient /api/me 503 and recovers via retry without re-exchanging code', async () => {
    seedOAuthStorage()
    let meCalls = 0
    fetchMock.mockImplementation(async (input, init) => {
      const path = new URL(toRequest(input, init).url).pathname
      if (path === '/api/auth/google/exchange') return jsonResponse(tokenResponse('google-access-503'))
      if (path === '/api/auth/csrf') return jsonResponse(csrfPayload)
      if (path === '/api/me') {
        meCalls += 1
        return meCalls === 1
          ? jsonResponse({ message: 'temporarily unavailable' }, 503)
          : jsonResponse(googleProfile)
      }
      return jsonResponse({})
    })

    await renderCallback()

    expect(store.getState().auth.status).toBe('authenticated')
    expect(store.getState().auth.accessToken).toBe('google-access-503')
    expect(container.textContent).toContain('could not load your profile')
    expect(container.textContent).not.toContain('Invalid email or password')

    const retryButton = container.querySelector<HTMLButtonElement>('button')
    expect(retryButton?.textContent).toBe('Try again')

    await act(async () => {
      retryButton?.click()
      await new Promise((resolve) => setTimeout(resolve, 30))
    })

    const exchangeCalls = fetchMock.mock.calls.filter(
      ([input, init]) => new URL(toRequest(input, init).url).pathname === '/api/auth/google/exchange',
    )
    expect(exchangeCalls).toHaveLength(1)
    expect(meCalls).toBe(2)
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/dashboard')
  })

  it('handles token exchange 401 without calling /api/me or showing an email/password error', async () => {
    seedOAuthStorage()
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: false, message: 'Google sign in could not be completed' }, 401),
    )

    await renderCallback()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(store.getState().auth.status).toBe('unauthenticated')
    expect(store.getState().auth.accessToken).toBeNull()
    expect(container.textContent).toContain('Google sign-in could not be completed')
    expect(container.textContent).not.toContain('Invalid email or password')
    expect(container.querySelector('button')).toBeNull()
  })

  it('rejects invalid OAuth callback state without making backend requests', async () => {
    seedOAuthStorage('expected-state')

    await renderCallback('/auth/google/callback?code=auth-code-1&state=wrong-state')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Google sign-in could not be completed')
    expect(sessionStorage.getItem(googleLoginStorageKeys.state)).toBeNull()
  })

  it('handles OAuth access_denied cancellation cleanly without making backend requests', async () => {
    seedOAuthStorage()

    await renderCallback(`/auth/google/callback?error=access_denied&state=${callbackState}`)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Google sign-in was cancelled')
    expect(container.textContent).not.toContain('Invalid email or password')
    expect(sessionStorage.getItem(googleLoginStorageKeys.state)).toBeNull()
  })

  it('exchanges the authorization code only once under React StrictMode double-mount', async () => {
    seedOAuthStorage()
    fetchMock.mockImplementation(async (input, init) => {
      const path = new URL(toRequest(input, init).url).pathname
      if (path === '/api/auth/google/exchange') return jsonResponse(tokenResponse('strict-access'))
      if (path === '/api/auth/csrf') return jsonResponse(csrfPayload)
      if (path === '/api/me') return jsonResponse(googleProfile)
      return jsonResponse({})
    })

    await renderCallback(`/auth/google/callback?code=strict-code&state=${callbackState}`, true)

    const paths = fetchMock.mock.calls.map(([input, init]) => new URL(toRequest(input, init).url).pathname)
    expect(paths).toEqual(['/api/auth/google/exchange', '/api/auth/csrf', '/api/me'])
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/dashboard')
    expect(store.getState().auth.accessToken).toBe('strict-access')
  })
})
