import { useLocation } from 'react-router-dom'
import { IS_CLERK_AUTH } from '@/features/auth/authConfig'
import AuthBrandPanel from './components/AuthBrandPanel'
import AuthFormCard from './components/AuthFormCard'
import AuthLayout from './components/AuthLayout'
import ClerkAuthFormCard from './components/ClerkAuthFormCard'

function resolveReturnUrl(search: string): string {
  const params = new URLSearchParams(search)
  const queryReturnUrl = params.get('returnUrl')
  if (queryReturnUrl && queryReturnUrl.startsWith('/') && !queryReturnUrl.startsWith('//')) {
    return queryReturnUrl
  }
  return '/dashboard'
}

function RegisterPage() {
  const location = useLocation()
  const returnUrl = resolveReturnUrl(location.search)

  return (
    <AuthLayout
      brandPanel={<AuthBrandPanel mode="register" />}
      form={
        IS_CLERK_AUTH ? (
          <ClerkAuthFormCard mode="register" returnUrl={returnUrl} />
        ) : (
          <AuthFormCard mode="register" />
        )
      }
    />
  )
}

export default RegisterPage
