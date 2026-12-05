// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AuthBootstrap from './AuthBootstrap'
import { authApi } from './authApi'
import authReducer, {
  setAccessToken,
  setCsrf,
  setUnauthenticated,
} from './authSlice'
import { googleLoginStorageKeys } from './googleLogin'
import { baseApi } from '@/services/api/baseApi'
import { workspaceApi } from '@/features/workspaces/workspaceApi'
import AppRoutes from '@/routes/AppRoutes'

const accessToken = (token: string) => ({
  success: true,
  message: 'ok',
  data: {
    accessToken: token,
    tokenType: 'Bearer',
    expiresIn: 3600,
    user: null,
  },
})

const profile = {
  sub: 'user-1',
  username: 'alex',
  email: 'alex@example.com',
  emailVerified: true,
  name: 'Alex Example',
  firstName: 'Alex',
  lastName: 'Example',
  avatarUrl: null,
}

type TestStore = ReturnType<typeof createTestStore>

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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function requestAt(index: number) {
  const [input, init] = fetchMock.mock.calls[index] ?? []
  return input instanceof Request
    ? input
    : new Request(input as RequestInfo, init)
}

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({}))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('auth API base query', () => {
  it('uses credentials and the server-provided CSRF header for logout', async () => {
    const store = createTestStore()
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }))
      .mockResolvedValueOnce(jsonResponse({ success: true, message: 'ok', data: null }))

    await store.dispatch(authApi.endpoints.logout.initiate()).unwrap()

    expect(new URL(requestAt(0).url).pathname).toBe('/api/auth/csrf')
    expect(new URL(requestAt(1).url).pathname).toBe('/api/auth/logout')
    expect(requestAt(1).credentials).toBe('include')
    expect(requestAt(1).headers.get('X-SESSION-CSRF')).toBe('csrf-value')
  })

  it('retrieves CSRF configuration and blocks refresh without a valid configuration', async () => {
    const store = createTestStore()
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }),
    )

    await expect(
      store.dispatch(authApi.endpoints.getCsrf.initiate()).unwrap(),
    ).resolves.toEqual({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' })
    await expect(
      store.dispatch(authApi.endpoints.refresh.initiate()).unwrap(),
    ).rejects.toBeDefined()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('uses the current access token on protected API requests', async () => {
    const store = createTestStore()
    store.dispatch(setAccessToken({ accessToken: 'access-current', expiresIn: 300 }))
    fetchMock.mockResolvedValueOnce(jsonResponse(profile))

    await store.dispatch(authApi.endpoints.getCurrentUser.initiate()).unwrap()

    expect(requestAt(0).headers.get('Authorization')).toBe('Bearer access-current')
    expect(requestAt(0).credentials).toBe('include')
  })

  it('keeps login access tokens out of RTK Query result caches', async () => {
    const store = createTestStore()
    localStorage.clear()
    fetchMock.mockResolvedValueOnce(jsonResponse(accessToken('access-login')))

    await store.dispatch(
      authApi.endpoints.login.initiate({
        email: 'alex@example.com',
        password: 'StrongPass1',
      }),
    ).unwrap()

    expect(store.getState().auth.accessToken).toBe('access-login')
    expect(JSON.stringify(store.getState()[baseApi.reducerPath])).not.toContain(
      'access-login',
    )
    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
    expect(localStorage.getItem('username')).toBeNull()
    localStorage.clear()
  })

  it('exchanges the Google authorization code through the backend and stores only the access token', async () => {
    const store = createTestStore()
    fetchMock.mockResolvedValueOnce(jsonResponse(accessToken('google-access')))

    await store.dispatch(authApi.endpoints.googleLoginExchange.initiate({
      code: 'one-time-code',
      codeVerifier: 'a'.repeat(43),
      nonce: 'random-nonce-value',
    })).unwrap()

    const request = requestAt(0)
    expect(new URL(request.url).pathname).toBe('/api/auth/google/exchange')
    expect(request.method).toBe('POST')
    expect(await request.json()).toEqual({
      code: 'one-time-code',
      codeVerifier: 'a'.repeat(43),
      nonce: 'random-nonce-value',
    })
    expect(store.getState().auth.accessToken).toBe('google-access')
  })

  it('clears workspace, project, and member caches across logout and account replacement', async () => {
    const store = createTestStore()
    store.dispatch(setCsrf({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }))
    const workspaces = {
      'access-a': [{
        id: 'workspace-a',
        name: 'Workspace A',
        slug: 'workspace-a',
        ownerUserId: 'user-a',
        currentUserRole: 'OWNER',
        createdAt: '2026-12-05T00:00:00Z',
        updatedAt: '2026-12-05T00:00:00Z',
      }],
      'access-b': [{
        id: 'workspace-b',
        name: 'Workspace B',
        slug: 'workspace-b',
        ownerUserId: 'user-b',
        currentUserRole: 'OWNER',
        createdAt: '2026-12-05T00:00:00Z',
        updatedAt: '2026-12-05T00:00:00Z',
      }],
      'access-c': [],
    }
    const member = (userId: string, keycloakId: string) => [{
      userId,
      fullName: `Member ${userId}`,
      email: `${userId}@example.com`,
      role: 'MEMBER',
      avatarUrl: null,
      keycloakId,
    }]
    let resolveLogout: ((response: Response) => void) | undefined
    let signalLogoutStarted: (() => void) | undefined
    const logoutStarted = new Promise<void>((resolve) => {
      signalLogoutStarted = resolve
    })
    fetchMock.mockImplementation(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      const authorization = request.headers.get('Authorization')
      if (path === '/api/auth/login') {
        const body = await request.clone().json() as { email: string }
        const token = body.email === 'a@example.com'
          ? 'access-a'
          : body.email === 'b@example.com'
            ? 'access-b'
            : 'access-c'
        return jsonResponse(accessToken(token))
      }
      if (path === '/api/auth/csrf') {
        return jsonResponse({ token: 'csrf-value', headerName: 'X-CSRF-TOKEN' })
      }
      if (path === '/api/auth/logout') {
        signalLogoutStarted?.()
        return new Promise<Response>((resolve) => {
          resolveLogout = resolve
        })
      }
      if (path === '/api/workspaces') {
        return jsonResponse(workspaces[authorization?.replace('Bearer ', '') as keyof typeof workspaces] ?? [])
      }
      if (path === '/api/workspaces/workspace-a/projects') {
        return jsonResponse([{
          id: 'project-a',
          workspaceId: 'workspace-a',
          name: 'Project A',
          description: null,
          status: 'ACTIVE',
          createdByUserId: 'user-a',
          createdAt: '2026-12-05T00:00:00Z',
          updatedAt: '2026-12-05T00:00:00Z',
        }])
      }
      if (path === '/api/workspaces/workspace-b/projects') {
        return jsonResponse([{
          id: 'project-b',
          workspaceId: 'workspace-b',
          name: 'Project B',
          description: null,
          status: 'ACTIVE',
          createdByUserId: 'user-b',
          createdAt: '2026-12-05T00:00:00Z',
          updatedAt: '2026-12-05T00:00:00Z',
        }])
      }
      if (path === '/api/workspaces/workspace-a/members') {
        return jsonResponse(member('user-a', 'subject-a'))
      }
      if (path === '/api/workspaces/workspace-b/members') {
        return jsonResponse(member('user-b', 'subject-b'))
      }
      if (path === '/api/workspaces/workspace-a/projects/project-a/members') {
        return jsonResponse(member('user-a', 'subject-a'))
      }
      if (path === '/api/workspaces/workspace-b/projects/project-b/members') {
        return jsonResponse(member('user-b', 'subject-b'))
      }
      return jsonResponse({})
    })

    const login = (email: string) => store.dispatch(
      authApi.endpoints.login.initiate({ email, password: 'StrongPass1' }),
    ).unwrap()
    const loadAccountAData = async () => {
      await store.dispatch(workspaceApi.endpoints.listWorkspaces.initiate(undefined, { subscribe: false })).unwrap()
      await store.dispatch(workspaceApi.endpoints.listProjects.initiate('workspace-a', { subscribe: false })).unwrap()
      await store.dispatch(workspaceApi.endpoints.listWorkspaceMembers.initiate('workspace-a', { subscribe: false })).unwrap()
      await store.dispatch(workspaceApi.endpoints.listProjectMembers.initiate(
        { workspaceId: 'workspace-a', projectId: 'project-a' },
        { subscribe: false },
      )).unwrap()
    }

    await login('a@example.com')
    await loadAccountAData()
    expect(workspaceApi.endpoints.listWorkspaces.select()(store.getState()).data?.[0]?.id)
      .toBe('workspace-a')

    const logoutRequest = store.dispatch(authApi.endpoints.logout.initiate()).unwrap()
    await logoutStarted
    expect(store.getState().auth.status).toBe('unauthenticated')
    expect(workspaceApi.endpoints.listWorkspaces.select()(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listProjects.select('workspace-a')(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listWorkspaceMembers.select('workspace-a')(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listProjectMembers.select({
      workspaceId: 'workspace-a',
      projectId: 'project-a',
    })(store.getState()).data).toBeUndefined()

    resolveLogout?.(jsonResponse({ success: true, message: 'ok', data: null }))
    await logoutRequest

    await login('b@example.com')
    const workspaceB = await store.dispatch(
      workspaceApi.endpoints.listWorkspaces.initiate(undefined, { subscribe: false }),
    ).unwrap()
    expect(workspaceB.map(({ id }) => id)).toEqual(['workspace-b'])
    const workspaceRequests = fetchMock.mock.calls
      .map(([input, init]) => input instanceof Request ? input : new Request(input as RequestInfo, init))
      .filter((request) => new URL(request.url).pathname === '/api/workspaces')
    expect(workspaceRequests.at(-1)?.headers.get('Authorization')).toBe('Bearer access-b')
    expect(workspaceApi.endpoints.listProjects.select('workspace-a')(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listWorkspaceMembers.select('workspace-a')(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listProjectMembers.select({
      workspaceId: 'workspace-a',
      projectId: 'project-a',
    })(store.getState()).data).toBeUndefined()

    await store.dispatch(workspaceApi.endpoints.listProjects.initiate('workspace-b', { subscribe: false })).unwrap()
    await store.dispatch(workspaceApi.endpoints.listWorkspaceMembers.initiate('workspace-b', { subscribe: false })).unwrap()
    await store.dispatch(workspaceApi.endpoints.listProjectMembers.initiate(
      { workspaceId: 'workspace-b', projectId: 'project-b' },
      { subscribe: false },
    )).unwrap()
    await login('c@example.com')
    expect(workspaceApi.endpoints.listWorkspaces.select()(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listProjects.select('workspace-b')(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listWorkspaceMembers.select('workspace-b')(store.getState()).data).toBeUndefined()
    expect(workspaceApi.endpoints.listProjectMembers.select({
      workspaceId: 'workspace-b',
      projectId: 'project-b',
    })(store.getState()).data).toBeUndefined()
    const emptyWorkspaceList = await store.dispatch(
      workspaceApi.endpoints.listWorkspaces.initiate(undefined, { subscribe: false }),
    ).unwrap()
    expect(emptyWorkspaceList).toEqual([])
  })

  it('clears user-scoped state as soon as logout starts, even when the server is unavailable', async () => {
    const store = createTestStore()
    store.dispatch(setAccessToken({ accessToken: 'access-current', expiresIn: 300 }))
    store.dispatch(setCsrf({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }))
    fetchMock.mockImplementation(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      if (new URL(request.url).pathname === '/api/auth/csrf') {
        return jsonResponse({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' })
      }
      return new URL(request.url).pathname === '/api/workspaces'
        ? jsonResponse([{
            id: 'workspace-current',
            name: 'Current workspace',
            slug: 'current',
            ownerUserId: 'user-current',
            currentUserRole: 'OWNER',
            createdAt: '2026-12-05T00:00:00Z',
            updatedAt: '2026-12-05T00:00:00Z',
          }])
        : jsonResponse({ message: 'logout unavailable' }, 503)
    })
    await store.dispatch(
      workspaceApi.endpoints.listWorkspaces.initiate(undefined, { subscribe: false }),
    ).unwrap()

    await expect(
      store.dispatch(authApi.endpoints.logout.initiate()).unwrap(),
    ).rejects.toBeDefined()

    expect(store.getState().auth.status).toBe('unauthenticated')
    expect(workspaceApi.endpoints.listWorkspaces.select()(store.getState()).data).toBeUndefined()
  })

  it('does not retry a logout 401 or leave the previous account authenticated', async () => {
    const store = createTestStore()
    store.dispatch(setAccessToken({ accessToken: 'access-current', expiresIn: 300 }))
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: 'csrf-value', headerName: 'X-CSRF-TOKEN' }))
      .mockResolvedValueOnce(jsonResponse({ message: 'unauthorized' }, 401))

    await expect(
      store.dispatch(authApi.endpoints.logout.initiate()).unwrap(),
    ).rejects.toBeDefined()

    expect(store.getState().auth.status).toBe('unauthenticated')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls.filter(([input]) => {
      const request = input instanceof Request ? input : new Request(input as RequestInfo)
      return new URL(request.url).pathname === '/api/auth/logout'
    })).toHaveLength(1)
  })

  it('does not retry or apply an in-flight refresh after the account changes', async () => {
    const protectedApi = baseApi.injectEndpoints({
      endpoints: (build) => ({
        protectedDuringSwitch: build.query<unknown, void>({
          query: () => '/api/test/account-switch',
        }),
      }),
    })
    const store = createTestStore()
    store.dispatch(setAccessToken({ accessToken: 'access-a', expiresIn: 300 }))
    store.dispatch(setCsrf({ token: 'csrf-value', headerName: 'X-CSRF-TOKEN' }))
    let resolveRefresh: ((response: Response) => void) | undefined
    fetchMock.mockImplementation(async (input) => {
      const request = input instanceof Request ? input : new Request(input)
      const path = new URL(request.url).pathname
      if (path === '/api/auth/refresh') {
        return new Promise<Response>((resolve) => {
          resolveRefresh = resolve
        })
      }
      if (request.headers.get('Authorization') === 'Bearer access-a') {
        return jsonResponse({ message: 'expired' }, 401)
      }
      return jsonResponse({ value: 'unexpected retry' })
    })

    const request = store.dispatch(
      protectedApi.endpoints.protectedDuringSwitch.initiate(),
    )
    await vi.waitFor(() => expect(resolveRefresh).toBeDefined())
    store.dispatch(setUnauthenticated())
    store.dispatch(setAccessToken({ accessToken: 'access-b', expiresIn: 300 }))
    resolveRefresh?.(jsonResponse(accessToken('access-old-refreshed')))

    await expect(request.unwrap()).rejects.toBeDefined()
    expect(fetchMock.mock.calls).toHaveLength(2)
    expect(store.getState().auth.accessToken).toBe('access-b')
  })

  it('shares one refresh across concurrent 401 responses and retries both requests', async () => {
    const protectedApi = baseApi.injectEndpoints({
      endpoints: (build) => ({
        firstProtected: build.query<string, void>({
          query: () => '/api/test/first',
        }),
        secondProtected: build.query<string, void>({
          query: () => '/api/test/second',
        }),
      }),
    })
    const store = createTestStore()
    store.dispatch(setAccessToken({ accessToken: 'access-old', expiresIn: 300 }))
    store.dispatch(setCsrf({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }))
    let refreshCalls = 0

    fetchMock.mockImplementation(async (input) => {
      const request = input instanceof Request ? input : new Request(input)
      const path = new URL(request.url).pathname
      if (path === '/api/auth/refresh') {
        refreshCalls += 1
        await new Promise((resolve) => setTimeout(resolve, 10))
        return jsonResponse(accessToken('access-new'))
      }
      if (request.headers.get('Authorization') === 'Bearer access-old') {
        return jsonResponse({ message: 'expired' }, 401)
      }
      return jsonResponse({ value: path })
    })

    const [first, second] = await Promise.all([
      store.dispatch(protectedApi.endpoints.firstProtected.initiate()).unwrap(),
      store.dispatch(protectedApi.endpoints.secondProtected.initiate()).unwrap(),
    ])

    expect(first).toEqual({ value: '/api/test/first' })
    expect(second).toEqual({ value: '/api/test/second' })
    expect(refreshCalls).toBe(1)
    expect(fetchMock).toHaveBeenCalledTimes(5)
    expect(requestAt(2).headers.get('X-SESSION-CSRF')).toBe('csrf-value')
    expect(requestAt(2).credentials).toBe('include')
    expect(requestAt(3).headers.get('Authorization')).toBe('Bearer access-new')
    expect(requestAt(4).headers.get('Authorization')).toBe('Bearer access-new')
  })

  it('does not refresh login or register failures and retries protected requests once', async () => {
    const store = createTestStore()
    store.dispatch(setAccessToken({ accessToken: 'access-old', expiresIn: 300 }))
    store.dispatch(setCsrf({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }))
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'invalid' }, 401))

    await expect(
      store.dispatch(
        authApi.endpoints.login.initiate({ email: 'a@example.com', password: 'bad' }),
      ).unwrap(),
    ).rejects.toBeDefined()
      fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'invalid' }, 401))
      await expect(
        store.dispatch(
          authApi.endpoints.register.initiate({
            username: 'alex',
            firstName: 'Alex',
            lastName: 'Example',
            email: 'a@example.com',
            password: 'invalid',
          }),
        ).unwrap(),
      ).rejects.toBeDefined()
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(
        fetchMock.mock.calls.some(([input]) => {
          const request = input instanceof Request ? input : new Request(input)
          return new URL(request.url).pathname === '/api/auth/refresh'
        }),
      ).toBe(false)

    fetchMock.mockReset()
    fetchMock.mockImplementation(async (input) => {
      const request = input instanceof Request ? input : new Request(input)
      if (new URL(request.url).pathname === '/api/auth/refresh') {
        return jsonResponse(accessToken('access-new'))
      }
      return jsonResponse({ message: 'still unauthorized' }, 401)
    })
    const protectedApi = baseApi.injectEndpoints({
      endpoints: (build) => ({
        protectedAgain: build.query<unknown, void>({
          query: () => '/api/test/retry-once',
        }),
      }),
    })

    await expect(
      store.dispatch(protectedApi.endpoints.protectedAgain.initiate()).unwrap(),
    ).rejects.toBeDefined()
    const protectedCalls = fetchMock.mock.calls.filter(([input]) => {
      const request = input instanceof Request ? input : new Request(input)
      return new URL(request.url).pathname === '/api/test/retry-once'
    })
    expect(protectedCalls).toHaveLength(2)
    expect(store.getState().auth.status).toBe('unauthenticated')
  })

  it.each([
    [401, 'unauthenticated', null],
    [503, 'recoverable-error', 'access-old'],
  ] as const)(
    'handles refresh HTTP %i without losing recoverable sessions',
    async (status, expectedStatus, expectedToken) => {
      const protectedApi = baseApi.injectEndpoints({
        endpoints: (build) => ({
          protectedStatus: build.query<unknown, void>({
            query: () => '/api/test/status',
          }),
        }),
      })
      const store = createTestStore()
      store.dispatch(setAccessToken({ accessToken: 'access-old', expiresIn: 300 }))
      store.dispatch(setCsrf({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }))
      fetchMock.mockImplementation(async (input) => {
        const request = input instanceof Request ? input : new Request(input)
        return new URL(request.url).pathname === '/api/auth/refresh'
          ? jsonResponse({ message: 'refresh failed' }, status)
          : jsonResponse({ message: 'expired' }, 401)
      })

      await expect(
        store.dispatch(protectedApi.endpoints.protectedStatus.initiate()).unwrap(),
      ).rejects.toBeDefined()
      expect(store.getState().auth.status).toBe(expectedStatus)
      expect(store.getState().auth.accessToken).toBe(expectedToken)
    },
  )

  it('preserves session state when refresh fails due to a network error', async () => {
    const protectedApi = baseApi.injectEndpoints({
      endpoints: (build) => ({
        protectedOffline: build.query<unknown, void>({
          query: () => '/api/test/offline',
        }),
      }),
    })
    const store = createTestStore()
    store.dispatch(setAccessToken({ accessToken: 'access-old', expiresIn: 300 }))
    store.dispatch(setCsrf({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' }))
    fetchMock.mockImplementation(async (input) => {
      const request = input instanceof Request ? input : new Request(input)
      if (new URL(request.url).pathname === '/api/auth/refresh') {
        throw new TypeError('Network unavailable')
      }
      return jsonResponse({ message: 'expired' }, 401)
    })

    await expect(
      store.dispatch(protectedApi.endpoints.protectedOffline.initiate()).unwrap(),
    ).rejects.toBeDefined()
    expect(store.getState().auth.status).toBe('recoverable-error')
    expect(store.getState().auth.accessToken).toBe('access-old')
  })
})

describe('protected application routes', () => {
  let root: Root
  let container: HTMLDivElement
  let store: TestStore

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    store = createTestStore()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  it('does not execute protected workspace queries before authentication is initialized', async () => {
    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <MemoryRouter initialEntries={['/dashboard']}>
              <AppRoutes />
            </MemoryRouter>
          </Provider>
        </StrictMode>,
      )
    })

    expect(container.textContent).toContain('Loading...')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('auth bootstrap', () => {
  let root: Root
  let container: HTMLDivElement
  let store: TestStore

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    store = createTestStore()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  async function renderBootstrap() {
    await act(async () => {
      root.render(
        <StrictMode>
          <Provider store={store}>
            <AuthBootstrap>
              <main>Public page</main>
            </AuthBootstrap>
          </Provider>
        </StrictMode>,
      )
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }

  it('keeps public content rendered and restores the session once in StrictMode', async () => {
    fetchMock.mockImplementation(async (input) => {
      const request = input instanceof Request ? input : new Request(input)
      switch (new URL(request.url).pathname) {
        case '/api/auth/csrf':
          return jsonResponse({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' })
        case '/api/auth/refresh':
          return jsonResponse(accessToken('access-restored'))
        default:
          return jsonResponse(profile)
      }
    })

    await renderBootstrap()

    expect(container.textContent).toContain('Public page')
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(store.getState().auth.status).toBe('authenticated')
    expect(store.getState().auth.accessToken).toBe('access-restored')
    expect(JSON.stringify(store.getState()[baseApi.reducerPath])).not.toContain(
      'access-restored',
    )
    expect(
      store.getState()[baseApi.reducerPath].queries['getCurrentUser(undefined)']?.data,
    ).toEqual(profile)
  })

  it.each([
    [401, 'unauthenticated'],
    [503, 'recoverable-error'],
  ] as const)(
    'initializes safely when refresh returns HTTP %i',
    async (status, expectedStatus) => {
      fetchMock.mockImplementation(async (input) => {
        const request = input instanceof Request ? input : new Request(input)
        return new URL(request.url).pathname === '/api/auth/csrf'
          ? jsonResponse({ token: 'csrf-value', headerName: 'X-SESSION-CSRF' })
          : jsonResponse({ message: 'refresh failed' }, status)
      })

      await renderBootstrap()

      expect(container.textContent).toContain('Public page')
      expect(store.getState().auth.status).toBe(expectedStatus)
      expect(fetchMock).toHaveBeenCalledTimes(2)
    },
  )

  it('keeps public pages available when CSRF bootstrap hits a network error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network unavailable'))

    await renderBootstrap()

    expect(container.textContent).toContain('Public page')
    expect(store.getState().auth.status).toBe('recoverable-error')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('keeps a temporary bootstrap failure recoverable and retries without reloading', async () => {
    let csrfRequests = 0
    fetchMock.mockImplementation(async (input, init) => {
      const request = input instanceof Request
        ? input
        : new Request(input as RequestInfo, init)
      const path = new URL(request.url).pathname
      if (path === '/api/auth/csrf') {
        csrfRequests += 1
        return csrfRequests === 1
          ? jsonResponse({ message: 'temporarily unavailable' }, 503)
          : jsonResponse({ token: 'csrf-value', headerName: 'X-CSRF-TOKEN' })
      }
      if (path === '/api/auth/refresh') return jsonResponse(accessToken('restored-access'))
      if (path === '/api/me') return jsonResponse(profile)
      return jsonResponse([])
    })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AuthBootstrap>
              <AppRoutes />
            </AuthBootstrap>
          </MemoryRouter>
        </Provider>,
      )
    })
    for (let attempt = 0; attempt < 10 && store.getState().auth.status === 'initializing'; attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    expect(store.getState().auth.status).toBe('recoverable-error')
    expect(container.textContent).toContain('Your sign-in has not been cleared')
    expect(container.textContent).toContain('Try again')
    expect(fetchMock.mock.calls).toHaveLength(1)

    await act(async () => {
      container.querySelector('button')?.click()
    })
    for (let attempt = 0; attempt < 20 && !container.textContent?.includes('Create your first workspace'); attempt += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    expect(store.getState().auth.status).toBe('authenticated')
    expect(container.textContent).toContain('Create your first workspace')
  })

  it('removes legacy auth values from localStorage without touching OAuth session state', async () => {
    localStorage.setItem('token', 'legacy-token')
    localStorage.setItem('user', '{"id":"legacy-user"}')
    localStorage.setItem('username', 'legacy-name')
    localStorage.setItem('unrelated-setting', 'keep-me')
    sessionStorage.setItem(googleLoginStorageKeys.state, 'oauth-state')
    sessionStorage.setItem(googleLoginStorageKeys.nonce, 'oauth-nonce')
    sessionStorage.setItem(googleLoginStorageKeys.verifier, 'oauth-verifier')

    await renderBootstrap()

    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
    expect(localStorage.getItem('username')).toBeNull()
    expect(localStorage.getItem('unrelated-setting')).toBe('keep-me')
    expect(sessionStorage.getItem(googleLoginStorageKeys.state)).toBe('oauth-state')
    expect(sessionStorage.getItem(googleLoginStorageKeys.nonce)).toBe('oauth-nonce')
    expect(sessionStorage.getItem(googleLoginStorageKeys.verifier)).toBe('oauth-verifier')

    localStorage.clear()
    sessionStorage.clear()
  })
})
