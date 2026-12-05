// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AuthFormCard from './AuthFormCard'
import authReducer from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'

const validRegistration = {
  firstName: 'John',
  lastName: 'Doe',
  username: 'john.doe',
  email: 'john@example.com',
  password: 'Password123',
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

let root: Root
let container: HTMLDivElement
let store: ReturnType<typeof createTestStore>
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  store = createTestStore()
  fetchMock = vi.fn<typeof fetch>(async () => response({ success: true, message: 'ok', data: null }))
  vi.stubGlobal('fetch', fetchMock)
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

async function renderRegister() {
  await act(async () => {
    root.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/register']}>
          <AuthFormCard mode="register" />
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

function fillRegistration(values = validRegistration) {
  changeInput('auth-first-name', values.firstName)
  changeInput('auth-last-name', values.lastName)
  changeInput('auth-username', values.username)
  changeInput('auth-email', values.email)
  changeInput('auth-password', values.password)
  const terms = container.querySelector<HTMLInputElement>('.auth-terms-field input')
  if (!terms) throw new Error('Terms checkbox was not rendered')
  act(() => terms.click())
}

function submitForm() {
  const form = container.querySelector('form')
  if (!form) throw new Error('Register form was not rendered')
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

function getRequest(index: number) {
  const request = fetchMock.mock.calls[index]?.[0]
  if (!(request instanceof Request)) throw new Error(`Request ${index} was not created`)
  return request
}

describe('registration form', () => {
  it('renders the five backend fields in order with the name fields grouped', async () => {
    await renderRegister()

    expect(
      Array.from(container.querySelectorAll<HTMLInputElement>('.auth-form input'))
        .filter((input) => input.type !== 'checkbox')
        .map((input) => input.id),
    ).toEqual([
      'auth-first-name',
      'auth-last-name',
      'auth-username',
      'auth-email',
      'auth-password',
    ])
    expect(
      container.querySelector('.auth-name-row #auth-first-name'),
    ).not.toBeNull()
    expect(
      container.querySelector('.auth-name-row #auth-last-name'),
    ).not.toBeNull()
    expect(container.textContent).toContain('Terms of Service')
    expect(container.textContent).toContain('Privacy Policy')
    expect(container.textContent).toContain('Sign In')
  })

  it('validates required fields, username, email, password, and terms before requesting', async () => {
    await renderRegister()
    submitForm()

    expect(container.textContent).toContain('Enter your first name.')
    expect(container.textContent).toContain('Enter your last name.')
    expect(container.textContent).toContain('Enter a username.')
    expect(container.textContent).toContain('Enter your email address.')
    expect(container.textContent).toContain('Enter your password.')
    expect(container.textContent).toContain('Please accept the Terms of Service to continue.')
    expect(fetchMock).not.toHaveBeenCalled()

    fillRegistration({
      ...validRegistration,
      username: 'bad name',
      email: 'not-an-email',
      password: 'alllowercase',
    })
    submitForm()

    expect(container.textContent).toContain(
      'Use only letters, numbers, dots, underscores, and hyphens.',
    )
    expect(container.textContent).toContain('Enter a valid email address.')
    expect(container.textContent).toContain(
      'Include an uppercase letter, a lowercase letter, and a number.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('enforces backend field length limits', async () => {
    await renderRegister()
    fillRegistration({
      firstName: 'F'.repeat(161),
      lastName: 'L'.repeat(161),
      username: 'u'.repeat(101),
      email: `${'a'.repeat(315)}@a.com`,
      password: `A1${'a'.repeat(127)}`,
    })
    submitForm()

    expect(container.textContent).toContain(
      'First name must be 160 characters or fewer.',
    )
    expect(container.textContent).toContain(
      'Last name must be 160 characters or fewer.',
    )
    expect(container.textContent).toContain('Username must be 100 characters or fewer.')
    expect(container.textContent).toContain('Email must be 320 characters or fewer.')
    expect(container.textContent).toContain('Password must be 128 characters or fewer.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('submits exactly the backend payload and shows verification success without authenticating', async () => {
    fetchMock.mockResolvedValueOnce(
      response(
        {
          success: true,
          message: 'Registration successful',
          data: null,
        },
        201,
      ),
    )
    await renderRegister()
    const initialAuth = store.getState().auth
    fillRegistration()

    submitForm()
    await settle()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(getRequest(0).url).toContain('/api/auth/register')
    expect(await getRequest(0).clone().json()).toEqual(validRegistration)
    expect(Object.keys(await getRequest(0).clone().json())).toEqual([
      'username',
      'firstName',
      'lastName',
      'email',
      'password',
    ])
    expect(container.textContent).toContain('Check your email')
    expect(container.textContent).toContain('john@example.com')
    expect(container.textContent).toContain('Continue to Sign In')
    expect(store.getState().auth).toEqual(initialAuth)
    expect(store.getState().auth.accessToken).toBeNull()
    expect(fetchMock.mock.calls.map(([request]) => new URL((request as Request).url).pathname))
      .not.toContain('/api/me')
    expect(fetchMock.mock.calls.map(([request]) => new URL((request as Request).url).pathname))
      .not.toContain('/api/auth/refresh')
    expect(JSON.stringify(store.getState()[baseApi.reducerPath])).not.toContain(
      validRegistration.password,
    )
    expect(document.cookie).not.toContain('refresh')
    expect(container.querySelector<HTMLInputElement>('#auth-password')).toBeNull()
  })

  it('displays safe backend validation errors and clears the submitted password', async () => {
    fetchMock.mockResolvedValueOnce(
      response(
        {
          message: 'Validation failed',
          errors: { username: 'Username contains unsupported characters' },
          detail: 'internal trace',
        },
        400,
      ),
    )
    await renderRegister()
    fillRegistration()

    submitForm()
    await settle()

    expect(container.textContent).toContain('Username contains unsupported characters')
    expect(container.textContent).not.toContain('internal trace')
    expect(container.querySelector<HTMLInputElement>('#auth-password')?.value).toBe('')
    expect(store.getState().auth.accessToken).toBeNull()
  })

  it.each([
    [409, 'This username or email may already be registered.'],
    [429, 'Too many requests. Please wait a moment before trying again.'],
    [503, 'Registration is temporarily unavailable. Please try again later.'],
  ])('shows a safe registration message for HTTP %i', async (status, message) => {
    fetchMock.mockResolvedValueOnce(
      response({ message: 'backend keycloak detail', trace: 'hidden' }, status),
    )
    await renderRegister()
    fillRegistration()

    submitForm()
    await settle()

    expect(container.textContent).toContain(message)
    expect(container.textContent).not.toContain('backend keycloak detail')
  })

  it('handles a 502 as pending verification and resends only to the submitted email', async () => {
    fetchMock.mockResolvedValueOnce(
      response({ message: 'Email delivery failure; account may exist' }, 502),
    )
    await renderRegister()
    fillRegistration()

    submitForm()
    await settle()

    expect(container.textContent).toContain('Your account may have been created')
    expect(container.textContent).toContain('john@example.com')
    expect(container.textContent).not.toContain('rolled back')
    expect(container.querySelector<HTMLInputElement>('#auth-password')?.value).toBe('')
    expect(container.querySelector<HTMLButtonElement>('.auth-resend-button')).not.toBeNull()
    changeInput('auth-email', 'changed@example.com')
    expect(container.textContent).toContain(
      "Your account may have been created, but we couldn't deliver the verification email.",
    )
    expect(container.textContent).toContain('john@example.com')

    fetchMock.mockResolvedValueOnce(
      response({ success: true, message: 'Generic acknowledgement', data: null }),
    )
    const resend = container.querySelector<HTMLButtonElement>('.auth-resend-button')
    if (!resend) throw new Error('Resend action was not rendered')
    act(() => resend.click())
    await settle()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const resendUrl = new URL(getRequest(1).url)
    expect(resendUrl.pathname).toBe('/api/auth/resend-verification')
    expect(resendUrl.searchParams.get('email')).toBe('john@example.com')
    expect(container.textContent).toContain(
      'If the account exists and requires verification, a verification email may be sent.',
    )
    expect(container.textContent).not.toContain('Generic acknowledgement')
    expect(store.getState().auth.accessToken).toBeNull()
  })

  it('does not send repeated resend requests while one is pending', async () => {
    fetchMock.mockResolvedValueOnce(response({ message: 'mail failed' }, 502))
    await renderRegister()
    fillRegistration()
    submitForm()
    await settle()

    let resolveResend: ((value: Response) => void) | undefined
    fetchMock.mockImplementationOnce(
      () => new Promise<Response>((resolve) => {
        resolveResend = resolve
      }),
    )
    const resend = container.querySelector<HTMLButtonElement>('.auth-resend-button')
    if (!resend) throw new Error('Resend action was not rendered')
    act(() => {
      resend.click()
      resend.click()
    })
    await act(async () => Promise.resolve())

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(resend.disabled).toBe(true)
    await act(async () => {
      resolveResend?.(response({ success: true, message: 'ok', data: null }))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
  })

  it('handles resend service errors without exposing backend details', async () => {
    fetchMock.mockResolvedValueOnce(response({ message: 'mail failed' }, 502))
    await renderRegister()
    fillRegistration()
    submitForm()
    await settle()

    fetchMock.mockResolvedValueOnce(
      response({ message: 'keycloak internal error' }, 503),
    )
    const resend = container.querySelector<HTMLButtonElement>('.auth-resend-button')
    if (!resend) throw new Error('Resend action was not rendered')
    act(() => resend.click())
    await settle()

    expect(container.textContent).toContain(
      'We could not process that request right now. Please try again later.',
    )
    expect(container.textContent).not.toContain('keycloak internal error')
    expect(store.getState().auth.accessToken).toBeNull()
  })

  it('handles resend network errors without exposing the underlying exception', async () => {
    fetchMock.mockResolvedValueOnce(response({ message: 'mail failed' }, 502))
    await renderRegister()
    fillRegistration()
    submitForm()
    await settle()

    fetchMock.mockRejectedValueOnce(new TypeError('network secret'))
    const resend = container.querySelector<HTMLButtonElement>('.auth-resend-button')
    if (!resend) throw new Error('Resend action was not rendered')
    act(() => resend.click())
    await settle()

    expect(container.textContent).toContain(
      'Unable to connect. Check your internet connection and try again.',
    )
    expect(container.textContent).not.toContain('network secret')
  })

  it('displays a generic retryable network error without changing authentication state', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('network secret'))
    await renderRegister()
    const initialAuth = store.getState().auth
    fillRegistration()

    submitForm()
    await settle()

    expect(container.textContent).toContain(
      'Unable to connect. Check your internet connection and try again.',
    )
    expect(container.textContent).not.toContain('network secret')
    expect(store.getState().auth).toEqual(initialAuth)
    expect(container.querySelector<HTMLButtonElement>('.auth-submit')?.disabled).toBe(false)
  })

  it('prevents duplicate registration submissions while pending', async () => {
    let resolveRegistration: ((value: Response) => void) | undefined
    fetchMock.mockImplementationOnce(
      () => new Promise<Response>((resolve) => {
        resolveRegistration = resolve
      }),
    )
    await renderRegister()
    fillRegistration()

    submitForm()
    submitForm()
    await act(async () => Promise.resolve())

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(container.querySelector<HTMLButtonElement>('.auth-submit')?.disabled).toBe(true)
    await act(async () => {
      resolveRegistration?.(response({ success: true, message: 'ok', data: null }, 201))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
  })

  it('preserves the password visibility control', async () => {
    await renderRegister()
    const password = container.querySelector<HTMLInputElement>('#auth-password')
    const toggle = container.querySelector<HTMLButtonElement>('.auth-password-toggle')
    expect(password?.type).toBe('password')
    if (!toggle) throw new Error('Password visibility toggle was not rendered')

    act(() => toggle.click())

    expect(container.querySelector<HTMLInputElement>('#auth-password')?.type).toBe('text')
  })
})
