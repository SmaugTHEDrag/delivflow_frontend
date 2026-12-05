import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppStore } from '@/app/hooks'
import { authApi, useGoogleLoginExchangeMutation } from '@/features/auth/authApi'
import { googleLoginStorageKeys } from '@/features/auth/googleLogin'
import AuthBrandPanel from './components/AuthBrandPanel'
import AuthLayout from './components/AuthLayout'

function GoogleLoginCallbackPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [exchangeCode] = useGoogleLoginExchangeMutation()
  const [error, setError] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const state = params.get('state')
    return params.has('error')
      || !params.get('code')
      || !state
      || state !== sessionStorage.getItem(googleLoginStorageKeys.state)
      || !sessionStorage.getItem(googleLoginStorageKeys.nonce)
      || !sessionStorage.getItem(googleLoginStorageKeys.verifier)
      ? 'Google sign-in could not be completed. Please try again.'
      : ''
  })
  const started = useRef(false)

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

    if (providerError || !code || !returnedState || returnedState !== expectedState
      || !nonce || !codeVerifier) {
      return
    }

    void (async () => {
      try {
        await exchangeCode({ code, codeVerifier, nonce }).unwrap()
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
      } catch {
        setError('Google sign-in could not be completed. Please try again.')
      }
    })()
  }, [dispatch, exchangeCode, location.pathname, location.search, navigate, store])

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
