import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/react'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import { store } from '@/app/store'
import AuthBootstrap from '@/features/auth/AuthBootstrap'
import { CLERK_PUBLISHABLE_KEY, IS_CLERK_AUTH } from '@/features/auth/authConfig'
import './index.css'
import App from '@/App'

const routerTree = (
  <BrowserRouter>
    <AuthBootstrap>
      <App />
    </AuthBootstrap>
  </BrowserRouter>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      {IS_CLERK_AUTH ? (
        <ClerkProvider
          publishableKey={CLERK_PUBLISHABLE_KEY}
          signInUrl="/login"
          signUpUrl="/register"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
        >
          {routerTree}
        </ClerkProvider>
      ) : (
        routerTree
      )}
    </Provider>
  </StrictMode>,
)
