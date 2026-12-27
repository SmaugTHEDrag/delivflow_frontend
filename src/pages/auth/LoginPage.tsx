import { useLocation } from 'react-router-dom'
import { IS_CLERK_AUTH } from '@/features/auth/authConfig'
import AuthBrandPanel from './components/AuthBrandPanel'
import AuthFormCard from './components/AuthFormCard'
import AuthLayout from './components/AuthLayout'
import ClerkAuthFormCard from './components/ClerkAuthFormCard'

function resolveReturnUrl(search: string, state: unknown): string {
  const params = new URLSearchParams(search)
  const queryReturnUrl = params.get('returnUrl')
  if (queryReturnUrl && queryReturnUrl.startsWith('/') && !queryReturnUrl.startsWith('//')) {
    return queryReturnUrl
  }
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof state.from === 'string' &&
    state.from.startsWith('/') &&
    !state.from.startsWith('//')
  ) {
    return state.from
  }
  return '/dashboard'
}

function LoginPage() {
  const location = useLocation()
  const logoutFailed = location.state === 'logout-failed'
  const returnUrl = resolveReturnUrl(location.search, location.state)

  return (
    <AuthLayout
      brandPanel={<AuthBrandPanel mode="login" />}
      form={
        <>
          {logoutFailed && (
            <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              You were signed out on this device, but the server could not confirm session revocation.
            </p>
          )}
          {IS_CLERK_AUTH ? (
            <ClerkAuthFormCard mode="login" returnUrl={returnUrl} />
          ) : (
            <AuthFormCard mode="login" />
          )}
        </>
      }
    />
  )
}

export default LoginPage
