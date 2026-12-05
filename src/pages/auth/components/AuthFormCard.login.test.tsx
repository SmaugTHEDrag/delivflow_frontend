// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AuthFormCard from './AuthFormCard'
import authReducer from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'

const accessToken = 'test-access-token'
const userProfile = {
  sub: 'user-123',
  username: 'testuser',
  email: 'user@example.com',
  emailVerified: true,
  name: 'Test User',
  firstName: 'Test',
  lastName: 'User',
  avatarUrl: null,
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

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function LocationProbe() {
  const { pathname } = useLocation()
  return <output data-testid="location">{pathname}</output>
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
  fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    if (url.pathname === '/api/auth/login') {
      return response({
        success: true,
        message: 'Login successful',
        data: {
          accessToken,
          tokenType: 'Bearer',
          expiresIn: 300,
          user: null,
        },
      })
    }
    if (url.pathname === '/api/me') return response(userProfile)
    return response({})
  })
  vi.stubGlobal('fetch', fetchMock)
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

async function renderLogin() {
  await act(async () => {
    root.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/login']}>
          <AuthFormCard mode="login" />
          <LocationProbe />
        </MemoryRouter>
      </Provider>,
    )
  })
}

function changeInput(id: string, value: string) {
  const input = container.querySelector<HTMLInputElement>(`#${id}`)
  if (!input) throw new Error(`Input #${id} was not rendered`)
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  return input
}

function submitForm() {
  const form = container.querySelector('form')
  if (!form) throw new Error('Login form was not rendered')
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

function requestPath(input: RequestInfo | URL) {
  const url = input instanceof Request ? input.url : String(input)
  return new URL(url).pathname
}

describe('login form integration', () => {
  it('authenticates, fetches /api/me, caches the profile, and navigates home', async () => {
    await renderLogin()
    changeInput('auth-email', 'user@example.com')
    changeInput('auth-password', 'UserPassword123')

    submitForm()
    await settle()

    const requests = fetchMock.mock.calls.map(([input]) => requestPath(input))
    expect(requests).toEqual(['/api/auth/login', '/api/me'])
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/dashboard')
    expect(store.getState().auth).toMatchObject({
      accessToken,
      expiresIn: 300,
      status: 'authenticated',
    })
    expect(
      store.getState()[baseApi.reducerPath].queries['getCurrentUser(undefined)']?.data,
    ).toEqual(userProfile)
    expect(JSON.stringify(store.getState()[baseApi.reducerPath])).not.toContain(
      accessToken,
    )
    expect(JSON.stringify(store.getState()[baseApi.reducerPath])).not.toContain(
      'UserPassword123',
    )

    const loginRequest = fetchMock.mock.calls[0]?.[0]
    expect(loginRequest).toBeInstanceOf(Request)
    expect((loginRequest as Request).credentials).toBe('include')
    expect(await (loginRequest as Request).clone().json()).toEqual({
      email: 'user@example.com',
      password: 'UserPassword123',
    })
    expect(document.cookie).not.toContain('refresh')
    expect(container.querySelector<HTMLInputElement>('#auth-password')?.value).toBe('')
  })

  it('shows field-level errors for missing or invalid required values without a request', async () => {
    await renderLogin()
    submitForm()

    expect(container.textContent).toContain('Enter your email address.')
    expect(container.textContent).toContain('Enter your password.')
    expect(fetchMock).not.toHaveBeenCalled()

    changeInput('auth-email', 'not-an-email')
    changeInput('auth-password', 'x')
    submitForm()

    expect(container.textContent).toContain('Enter a valid email address.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    [401, 'Invalid email or password. Please try again.'],
    [429, 'Too many sign-in attempts. Please wait a moment and try again.'],
    [
      503,
      'The authentication service is temporarily unavailable. Please try again shortly.',
    ],
  ])('displays a safe message for HTTP %i and clears the password', async (status, message) => {
    fetchMock.mockResolvedValueOnce(
      response({ message: 'internal details must not be shown' }, status),
    )
    await renderLogin()
    changeInput('auth-email', 'user@example.com')
    const password = changeInput('auth-password', 'UserPassword123')

    submitForm()
    await settle()

    expect(container.textContent).toContain(message)
    expect(container.textContent).not.toContain('internal details')
    expect(password.value).toBe('')
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/login')
  })

  it('displays backend validation errors without exposing other response details', async () => {
    fetchMock.mockResolvedValueOnce(
      response(
        {
          message: 'Validation failed',
          errors: { email: 'Email must be valid' },
          detail: 'sensitive backend details',
        },
        400,
      ),
    )
    await renderLogin()
    changeInput('auth-email', 'user@example.com')
    changeInput('auth-password', 'UserPassword123')

    submitForm()
    await settle()

    expect(container.textContent).toContain('Email must be valid')
    expect(container.textContent).not.toContain('sensitive backend details')
  })

  it('shows a connection message after a network failure and allows retry', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network unavailable'))
    await renderLogin()
    changeInput('auth-email', 'user@example.com')
    changeInput('auth-password', 'UserPassword123')

    submitForm()
    await settle()

    expect(container.textContent).toContain(
      'Unable to connect. Check your internet connection and try again.',
    )
    expect(container.querySelector<HTMLInputElement>('#auth-password')?.value).toBe('')
    expect(container.querySelector<HTMLButtonElement>('.auth-submit')?.disabled).toBe(false)
  })

  it('prevents duplicate submissions while the login request is pending', async () => {
    let resolveLogin: ((value: Response) => void) | undefined
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveLogin = resolve
        }),
    )
    await renderLogin()
    changeInput('auth-email', 'user@example.com')
    changeInput('auth-password', 'UserPassword123')

    submitForm()
    submitForm()
    await act(async () => {
      await Promise.resolve()
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(container.querySelector<HTMLButtonElement>('.auth-submit')?.disabled).toBe(true)

    await act(async () => {
      resolveLogin?.(
        response({
          success: true,
          message: 'Login successful',
          data: { accessToken, tokenType: 'Bearer', expiresIn: 300, user: null },
        }),
      )
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
  })

  it('keeps a valid session and navigates home when profile sync is temporarily unavailable', async () => {
    fetchMock.mockResolvedValueOnce(
      response({
        success: true,
        message: 'Login successful',
        data: { accessToken, tokenType: 'Bearer', expiresIn: 300, user: null },
      }),
    )
    fetchMock.mockResolvedValueOnce(response({ message: 'unavailable' }, 503))
    await renderLogin()
    changeInput('auth-email', 'user@example.com')
    changeInput('auth-password', 'UserPassword123')

    submitForm()
    await settle()

    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/dashboard')
    expect(store.getState().auth.accessToken).toBe(accessToken)
    expect(store.getState().auth.status).toBe('authenticated')
  })
})
