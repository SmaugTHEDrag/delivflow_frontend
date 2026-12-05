import { useLocation } from 'react-router-dom'
import AuthBrandPanel from './components/AuthBrandPanel'
import AuthFormCard from './components/AuthFormCard'
import AuthLayout from './components/AuthLayout'

function LoginPage() {
  const location = useLocation()
  const logoutFailed = location.state === 'logout-failed'

  return (
    <AuthLayout
      brandPanel={<AuthBrandPanel mode="login" />}
      form={(
        <>
          {logoutFailed && (
            <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              You were signed out on this device, but the server could not confirm session revocation.
            </p>
          )}
          <AuthFormCard mode="login" />
        </>
      )}
    />
  )
}

export default LoginPage
