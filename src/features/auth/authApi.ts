import { baseApi } from '@/services/api/baseApi'
import type {
  AuthMutationResult,
  AuthResponse,
  CsrfResponse,
  GoogleLoginExchangeRequest,
  LoginRequest,
  RegisterRequest,
  UpdateMyProfileRequest,
  UserProfile,
} from './authTypes'
import { isAuthTokenResponse } from './authTypes'
import {
  beginAuthTransition,
  isCsrfConfiguration,
  setAccessToken,
  setAuthenticated,
  setRecoverableError,
  setCsrf,
  setUnauthenticated,
} from './authSlice'

function authFailureStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return undefined
  }
  return typeof error.status === 'number' ? error.status : undefined
}

function isAuthResponse(value: unknown): value is AuthResponse {
  if (typeof value !== 'object' || value === null) return false
  const response = value as Record<string, unknown>
  return typeof response.success === 'boolean' && typeof response.message === 'string'
}

function hasAccessToken(state: unknown): boolean {
  if (typeof state !== 'object' || state === null || !('auth' in state)) return false
  const auth = state.auth
  return (
    typeof auth === 'object' &&
    auth !== null &&
    'accessToken' in auth &&
    typeof auth.accessToken === 'string'
  )
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<AuthMutationResult, LoginRequest>({
      async queryFn(body, api, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/api/auth/login',
          method: 'POST',
          body,
        })
        if (result.error) return { error: result.error }
        if (!isAuthTokenResponse(result.data)) {
          api.dispatch(setRecoverableError())
          return {
            error: {
              status: 'CUSTOM_ERROR',
              error: 'The login response did not contain a valid access token.',
            },
          }
        }
        api.dispatch(setAccessToken(result.data.data))
        return {
          data: {
            success: result.data.success,
            message: result.data.message,
          },
        }
      },
      async onQueryStarted(_request, { dispatch, getState, queryFulfilled }) {
        const hadPreviousSession = hasAccessToken(getState())
        dispatch(beginAuthTransition())
        try {
          await queryFulfilled
          dispatch(baseApi.util.resetApiState())
          dispatch(setAuthenticated())
        } catch {
          dispatch(baseApi.util.resetApiState())
          if (hadPreviousSession) {
            dispatch(setAuthenticated())
          } else {
            dispatch(setUnauthenticated())
          }
        }
      },
    }),
    googleLoginExchange: build.mutation<AuthMutationResult, GoogleLoginExchangeRequest>({
      async queryFn(body, api, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/api/auth/google/exchange',
          method: 'POST',
          body,
        })
        if (result.error) return { error: result.error }
        if (!isAuthTokenResponse(result.data)) {
          api.dispatch(setRecoverableError())
          return {
            error: {
              status: 'CUSTOM_ERROR',
              error: 'Google sign-in response did not contain a valid access token.',
            },
          }
        }
        api.dispatch(setAccessToken(result.data.data))
        return {
          data: {
            success: result.data.success,
            message: result.data.message,
          },
        }
      },
      async onQueryStarted(_request, { dispatch, getState, queryFulfilled }) {
        const hadPreviousSession = hasAccessToken(getState())
        dispatch(beginAuthTransition())
        try {
          await queryFulfilled
          dispatch(baseApi.util.resetApiState())
          dispatch(setAuthenticated())
        } catch {
          dispatch(baseApi.util.resetApiState())
          if (hadPreviousSession) {
            dispatch(setAuthenticated())
          } else {
            dispatch(setUnauthenticated())
          }
        }
      },
    }),
    register: build.mutation<AuthResponse, RegisterRequest>({
      query: (body) => ({
        url: '/api/auth/register',
        method: 'POST',
        body,
      }),
    }),
    refresh: build.mutation<AuthMutationResult, void>({
      async queryFn(_arg, api, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/api/auth/refresh',
          method: 'POST',
        })
        if (result.error) return { error: result.error }
        if (!isAuthTokenResponse(result.data)) {
          api.dispatch(setRecoverableError())
          return {
            error: {
              status: 'CUSTOM_ERROR',
              error: 'The refresh response did not contain a valid access token.',
            },
          }
        }
        api.dispatch(setAccessToken(result.data.data))
        return {
          data: {
            success: result.data.success,
            message: result.data.message,
          },
        }
      },
      async onQueryStarted(_request, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled
        } catch (error) {
          if (authFailureStatus(error) === 401) {
            dispatch(setUnauthenticated())
            dispatch(baseApi.util.resetApiState())
          } else {
            dispatch(setRecoverableError())
          }
        }
      },
    }),
    logout: build.mutation<AuthResponse, void>({
      async queryFn(_arg, api, _extraOptions, baseQuery) {
        const csrfResult = await baseQuery('/api/auth/csrf')
        if (csrfResult.error) return { error: csrfResult.error }
        if (!isCsrfConfiguration(csrfResult.data)) {
          return {
            error: {
              status: 'CUSTOM_ERROR',
              error: 'The server did not return a valid CSRF configuration.',
            },
          }
        }

        api.dispatch(setCsrf(csrfResult.data))
        const result = await baseQuery({ url: '/api/auth/logout', method: 'POST' })
        if (result.error) return { error: result.error }
        if (!isAuthResponse(result.data)) {
          return {
            error: {
              status: 'CUSTOM_ERROR',
              error: 'The logout response was invalid.',
            },
          }
        }
        return { data: result.data }
      },
      async onQueryStarted(_request, { dispatch }) {
        dispatch(setUnauthenticated())
        dispatch(baseApi.util.resetApiState())
      },
    }),
    resendVerification: build.mutation<AuthResponse, { email: string }>({
      query: ({ email }) => ({
        url: '/api/auth/resend-verification',
        method: 'POST',
        params: { email },
      }),
    }),
    updateMyProfile: build.mutation<UserProfile, UpdateMyProfileRequest>({
      query: (body) => ({
        url: '/api/me',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['CurrentUser'],
    }),
    getCsrf: build.query<CsrfResponse, void>({
      query: () => '/api/auth/csrf',
    }),
    getCurrentUser: build.query<UserProfile, void>({
      query: () => '/api/me',
      providesTags: ['CurrentUser'],
    }),
  }),
})

export const {
  useLoginMutation,
  useGoogleLoginExchangeMutation,
  useRegisterMutation,
  useRefreshMutation,
  useLogoutMutation,
  useResendVerificationMutation,
  useUpdateMyProfileMutation,
  useGetCsrfQuery,
  useGetCurrentUserQuery,
} = authApi
