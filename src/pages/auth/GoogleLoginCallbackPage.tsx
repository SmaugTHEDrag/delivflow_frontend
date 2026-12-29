import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppStore } from '@/app/hooks'
import { authApi, useGoogleLoginExchangeMutation } from '@/features/auth/authApi'
import { isCsrfConfiguration, setCsrf } from '@/features/auth/authSlice'
import { googleLoginStorageKeys } from '@/features/auth/googleLogin'
import AuthBrandPanel from './components/AuthBrandPanel'
import AuthLayout from './components/AuthLayout'

function getErrorStatus(error: unknown): number | string | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return undefined
  }
  return typeof error.status === 'number' || typeof error.status === 'string'
    ? error.status
    : undefined
}

function getExchangeErrorMessage(error: unknown): string {
  const status = getErrorStatus(error)
  if (status === 503) {
    return 'The authentication service is temporarily unavailable. Please try again shortly.'
  }
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') {
    return 'Unable to connect. Check your internet connection and try again.'
  }
  return 'Google sign-in could not be completed. Please try again.'
}

function isTransientProfileError(error: unknown): boolean {
  const status = getErrorStatus(error)
  return (
    status === 'FETCH_ERROR' ||
    status === 'TIMEOUT_ERROR' ||
    (typeof status === 'number' && status >= 500)
  )
}

function getInitialCallbackError(search: string): string {
  const params = new URLSearchParams(search)
  const providerError = params.get('error')
  if (providerError === 'access_denied') {
    return 'Google sign-in was cancelled. You can try again whenever you are ready.'
  }
  const state = params.get('state')
  if (
    providerError ||
    !params.get('code') ||
    !state ||
    state !== sessionStorage.getItem(googleLoginStorageKeys.state) ||
    !sessionStorage.getItem(googleLoginStorageKeys.nonce) ||
    !sessionStorage.getItem(googleLoginStorageKeys.verifier)
  ) {
    return 'Google sign-in could not be completed. Please try again.'
  }
  return ''
}

function GoogleLoginCallbackPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [exchangeCode] = useGoogleLoginExchangeMutation()
  const [error, setError] = useState(() => getInitialCallbackError(location.search))
  const [canRetryProfile, setCanRetryProfile] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const started = useRef(false)

  const initializeProfile = useCallback(async () => {
    setError('')
    setCanRetryProfile(false)
    setIsRetrying(true)
    try {
      if (!isCsrfConfiguration(store.getState().auth.csrf)) {
        try {
          const csrf = await dispatch(
            authApi.endpoints.getCsrf.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          ).unwrap()
          if (isCsrfConfiguration(csrf)) {
            dispatch(setCsrf(csrf))
          }
        } catch {
          // CSRF can be fetched on demand before a refresh or logout; keep the authenticated session.
        }
      }

      await dispatch(
        authApi.endpoints.getCurrentUser.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      ).unwrap()
      if (store.getState().auth.status === 'unauthenticated') {
        setError('Your account could not be signed in. Please try again.')
        return
      }
      navigate('/dashboard', { replace: true })
    } catch (profileError) {
      if (store.getState().auth.status === 'unauthenticated' || !isTransientProfileError(profileError)) {
        setError('Your account could not be signed in. Please try again.')
        return
      }
      setCanRetryProfile(true)
      setError('You are signed in with Google, but DelivFlow could not load your profile right now. Please try again.')
    } finally {
      setIsRetrying(false)
    }
  }, [dispatch, navigate, store])

  useEffect(() => {
    if (started.current) return
    started.current = true

    const params = new URLSearchParams(location.search)
    const code = params.get('code')
    const returnedState = params.get('state')
    const providerError = params.get('error')
    const expectedState = sessionStorage.getItem(googleLoginStorageKeys.state)
    const nonce = sessionStorage.getItem(googleLoginStorageKeys.nonce)
    const codeVerifier = sessionStorage.getItem(googleLoginStorageKeys.verifier)

    sessionStorage.removeItem(googleLoginStorageKeys.state)
    sessionStorage.removeItem(googleLoginStorageKeys.nonce)
    sessionStorage.removeItem(googleLoginStorageKeys.verifier)
    navigate(location.pathname, { replace: true })

    if (
      providerError ||
      !code ||
      !returnedState ||
      returnedState !== expectedState ||
      !nonce ||
      !codeVerifier
    ) {
      return
    }

    void (async () => {
      try {
        await exchangeCode({ code, codeVerifier, nonce }).unwrap()
      } catch (exchangeError) {
        setError(getExchangeErrorMessage(exchangeError))
        return
      }
      await initializeProfile()
    })()
  }, [exchangeCode, initializeProfile, location.pathname, location.search, navigate])

  return (
    <AuthLayout
      brandPanel={<AuthBrandPanel mode="login" />}
      form={
        <section aria-live="polite" className="auth-form-card" role={error ? 'alert' : 'status'}>
          <div className="auth-form-heading">
            <h2>{error ? 'Sign-in unavailable' : 'Completing sign-in'}</h2>
            <p>
              {error
                ? error
                : 'Please wait while DelivFlow securely completes your Google sign-in.'}
            </p>
          </div>
          {canRetryProfile && (
            <button
              className="auth-submit"
              disabled={isRetrying}
              onClick={() => void initializeProfile()}
              type="button"
            >
              {isRetrying ? 'Retrying…' : 'Try again'}
            </button>
          )}
          {error && (
            <Link className="auth-submit auth-success-link" to="/login">
              Return to Sign In
            </Link>
          )}
        </section>
      }
    />
  )
}

export default GoogleLoginCallbackPage
