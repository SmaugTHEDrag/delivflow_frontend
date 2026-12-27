import { AuthenticateWithRedirectCallback } from '@clerk/react'
import { Navigate } from 'react-router-dom'
import { IS_CLERK_AUTH } from '@/features/auth/authConfig'
import AuthBrandPanel from './components/AuthBrandPanel'
import AuthLayout from './components/AuthLayout'

function ClerkSsoCallbackPage() {
  if (!IS_CLERK_AUTH) {
    return <Navigate to="/login" replace />
  }

  return (
    <AuthLayout
      brandPanel={<AuthBrandPanel mode="login" />}
      form={
        <section aria-live="polite" className="auth-form-card" role="status">
          <div className="auth-form-heading">
            <h2>Completing sign-in</h2>
            <p>Please wait while DelivFlow securely completes your Google sign-in.</p>
          </div>
          <AuthenticateWithRedirectCallback
            continueSignUpUrl="/register"
            signInFallbackRedirectUrl="/dashboard"
            signUpFallbackRedirectUrl="/dashboard"
          />
        </section>
      }
    />
  )
}

export default ClerkSsoCallbackPage
