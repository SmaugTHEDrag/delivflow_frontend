import {
  createApi,
  fetchBaseQuery,
  type FetchArgs,
  type FetchBaseQueryError,
  type FetchBaseQueryMeta,
  type BaseQueryApi,
  type QueryReturnValue,
} from '@reduxjs/toolkit/query/react'
import { IS_CLERK_AUTH } from '@/features/auth/authConfig'
import { getClerkToken } from '@/features/auth/clerkTokenBridge'
import {
  isCsrfConfiguration,
  setAccessToken,
  setCsrf,
  setRecoverableError,
  setUnauthenticated,
} from '@/features/auth/authSlice'
import { isAuthTokenResponse } from '@/features/auth/authTypes'

type ApiState = {
  auth: {
    accessToken: string | null
    csrf: { token: string; headerName: string } | null
    sessionGeneration: number
  }
}

type BaseQueryResult = QueryReturnValue<
  unknown,
  FetchBaseQueryError,
  FetchBaseQueryMeta
>

const excludedAuthPaths = new Set([
  '/api/auth/login',
  '/api/auth/google/exchange',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/csrf',
  '/api/auth/resend-verification',
])

function requestUrl(args: string | FetchArgs) {
  return (typeof args === 'string' ? args : args.url).split('?')[0]
}

function authState(state: unknown) {
  return (state as ApiState).auth
}

function customError(error: string): FetchBaseQueryError {
  return { status: 'CUSTOM_ERROR', error }
}

function clearSession(api: Pick<BaseQueryApi, 'dispatch'>) {
  api.dispatch(setUnauthenticated())
  api.dispatch(baseApi.util.resetApiState())
}

async function retryOnce(
  args: string | FetchArgs,
  api: BaseQueryApi,
  extraOptions: Parameters<typeof rawBaseQuery>[2],
  tokenUsed: string,
  sessionGeneration: number,
): Promise<BaseQueryResult> {
  const retry = await rawBaseQuery(args, api, extraOptions)
  const auth = authState(api.getState())
  if (
    retry.error?.status === 401 &&
    auth.accessToken === tokenUsed &&
    auth.sessionGeneration === sessionGeneration
  ) {
    clearSession(api)
  }
  return retry
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080',
  credentials: IS_CLERK_AUTH ? 'omit' : 'include',
  prepareHeaders: async (headers, { arg, getState }) => {
    const url = requestUrl(arg)

    if (IS_CLERK_AUTH) {
      if (!excludedAuthPaths.has(url) && !headers.has('Authorization')) {
        const token = await getClerkToken()
        if (token) {
          headers.set('Authorization', 'Bearer ' + token)
        }
      }
      return headers
    }

    const auth = authState(getState())

    if (!excludedAuthPaths.has(url) && auth.accessToken) {
      headers.set('Authorization', 'Bearer ' + auth.accessToken)
    }

    if (url === '/api/auth/refresh' || url === '/api/auth/logout') {
      if (isCsrfConfiguration(auth.csrf)) {
        headers.set(auth.csrf.headerName, auth.csrf.token)
      }
    }

    return headers
  },
})

let refreshPromise: {
  accessToken: string
  sessionGeneration: number
  promise: Promise<BaseQueryResult>
} | null = null

async function refreshWithCsrf(
  api: BaseQueryApi,
  extraOptions: Parameters<typeof rawBaseQuery>[2],
): Promise<BaseQueryResult> {
  if (!isCsrfConfiguration(authState(api.getState()).csrf)) {
    const csrfResult = await rawBaseQuery('/api/auth/csrf', api, extraOptions)
    if (csrfResult.error) return csrfResult
    if (!isCsrfConfiguration(csrfResult.data)) {
      return { error: customError('A valid CSRF configuration is required.') }
    }
    api.dispatch(setCsrf(csrfResult.data))
  }
  return rawBaseQuery(
    { url: '/api/auth/refresh', method: 'POST' },
    api,
    extraOptions,
  )
}

function withAuthorizationHeader(args: string | FetchArgs, token: string): FetchArgs {
  if (typeof args === 'string') {
    return {
      url: args,
      headers: { Authorization: 'Bearer ' + token },
    }
  }
  const existing = new Headers(args.headers as HeadersInit | undefined)
  existing.set('Authorization', 'Bearer ' + token)
  return {
    ...args,
    headers: existing,
  }
}

const baseQueryWithRefresh = async (
  args: string | FetchArgs,
  api: BaseQueryApi,
  extraOptions: Parameters<typeof rawBaseQuery>[2],
): Promise<BaseQueryResult> => {
  const url = requestUrl(args)

  if (IS_CLERK_AUTH) {
    const result = await rawBaseQuery(args, api, extraOptions)
    if (result.error?.status !== 401 || excludedAuthPaths.has(url)) {
      return result
    }
    const freshToken = await getClerkToken({ skipCache: true })
    if (!freshToken) {
      clearSession(api)
      return result
    }
    const retry = await rawBaseQuery(withAuthorizationHeader(args, freshToken), api, extraOptions)
    if (retry.error?.status === 401) {
      clearSession(api)
    }
    return retry
  }

  const auth = authState(api.getState())

  if (
    (url === '/api/auth/refresh' || url === '/api/auth/logout') &&
    !isCsrfConfiguration(auth.csrf)
  ) {
    return { error: customError('A valid CSRF configuration is required.') }
  }

  const originalToken = auth.accessToken
  const originalSessionGeneration = auth.sessionGeneration
  const result = await rawBaseQuery(args, api, extraOptions)
  if (result.error?.status !== 401 || excludedAuthPaths.has(url)) {
    return result
  }
  if (!originalToken) return result

  const latestAuth = authState(api.getState())
  if (latestAuth.sessionGeneration !== originalSessionGeneration) return result
  if (latestAuth.accessToken !== originalToken) {
    return latestAuth.accessToken
      ? retryOnce(args, api, extraOptions, latestAuth.accessToken, originalSessionGeneration)
      : result
  }

  if (
    !refreshPromise ||
    refreshPromise.accessToken !== originalToken ||
    refreshPromise.sessionGeneration !== originalSessionGeneration
  ) {
    refreshPromise = {
      accessToken: originalToken,
      sessionGeneration: originalSessionGeneration,
      promise: refreshWithCsrf(api, extraOptions),
    }
  }

  const pendingRefresh = refreshPromise.promise
  const refreshResult = await pendingRefresh
  if (refreshPromise?.promise === pendingRefresh) refreshPromise = null

  const authAfterRefresh = authState(api.getState())
  if (authAfterRefresh.sessionGeneration !== originalSessionGeneration) return result
  if (authAfterRefresh.accessToken !== originalToken) {
    return authAfterRefresh.accessToken
      ? retryOnce(args, api, extraOptions, authAfterRefresh.accessToken, originalSessionGeneration)
      : result
  }

  if (refreshResult.error) {
    if (refreshResult.error.status === 401) {
      clearSession(api)
    } else {
      api.dispatch(setRecoverableError())
    }
    return refreshResult
  }

  if (!isAuthTokenResponse(refreshResult.data)) {
    api.dispatch(setRecoverableError())
    return { error: customError('The refresh response did not contain a valid access token.') }
  }

  api.dispatch(setAccessToken(refreshResult.data.data))
  return retryOnce(
    args,
    api,
    extraOptions,
    refreshResult.data.data.accessToken,
    originalSessionGeneration,
  )
}

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithRefresh,
  tagTypes: [
    'CurrentUser',
    'Workspace',
    'Project',
    'ProjectTemplate',
    'WorkspaceMember',
    'WorkspaceInvitation',
    'ProjectMember',
    'Deliverable',
    'Comment',
    'Activity',
    'Notification',
    'NotificationPreferences',
    'Invoice',
    'Payment',
  ],
  endpoints: () => ({}),
})
