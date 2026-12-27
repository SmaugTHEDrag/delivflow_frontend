import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth, useClerk } from '@clerk/react'
import { authApi } from './authApi'
import { AuthBootstrapContext } from './authBootstrapContext'
import { CLERK_JWT_TEMPLATE, IS_CLERK_AUTH } from './authConfig'
import { setClerkSignOut, setClerkTokenGetter } from './clerkTokenBridge'
import {
  isCsrfConfiguration,
  setAuthenticated,
  setCsrf,
  setInitializing,
  setRecoverableError,
  setUnauthenticated,
} from './authSlice'
import { baseApi } from '@/services/api/baseApi'
import { useAppDispatch } from '@/app/hooks'

interface AuthBootstrapProps {
  children: ReactNode
}

const legacyAuthStorageKeys = ['token', 'user', 'username']

function clearLegacyAuthStorage() {
  for (const key of legacyAuthStorageKeys) {
    window.localStorage.removeItem(key)
  }
}

function errorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return undefined
  }
  return typeof error.status === 'number' ? error.status : undefined
}

function ClerkAuthBootstrap({ children }: AuthBootstrapProps) {
  const dispatch = useAppDispatch()
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const { signOut } = useClerk()
  const restoring = useRef(false)
  const [isRestoring, setIsRestoring] = useState(false)

  useEffect(() => {
    clearLegacyAuthStorage()
  }, [])

  useEffect(() => {
    setClerkTokenGetter((options) =>
      getToken({
        template: CLERK_JWT_TEMPLATE,
        ...(options?.skipCache ? { skipCache: true } : {}),
      }),
    )
    setClerkSignOut((options) => signOut(options))
    return () => {
      setClerkTokenGetter(null)
      setClerkSignOut(null)
    }
  }, [getToken, signOut])

  const syncClerkSession = useCallback(async () => {
    if (!isLoaded) {
      dispatch(setInitializing())
      return
    }
    if (!isSignedIn) {
      dispatch(setUnauthenticated())
      dispatch(baseApi.util.resetApiState())
      return
    }
    if (restoring.current) return
    restoring.current = true
    setIsRestoring(true)
    dispatch(setInitializing())
    dispatch(baseApi.util.resetApiState())

    try {
      await dispatch(
        authApi.endpoints.getCurrentUser.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      ).unwrap()
      dispatch(setAuthenticated())
    } catch (error) {
      const status = errorStatus(error)
      if (status === 401) {
        dispatch(setUnauthenticated())
      } else {
        dispatch(setRecoverableError())
      }
    } finally {
      restoring.current = false
      setIsRestoring(false)
    }
  }, [dispatch, isLoaded, isSignedIn])

  useEffect(() => {
    void syncClerkSession()
  }, [syncClerkSession])

  const retrySession = useCallback(() => {
    void syncClerkSession()
  }, [syncClerkSession])

  return (
    <AuthBootstrapContext.Provider value={{ retrySession, isRestoring }}>
      {children}
    </AuthBootstrapContext.Provider>
  )
}

function KeycloakAuthBootstrap({ children }: AuthBootstrapProps) {
  const dispatch = useAppDispatch()
  const started = useRef(false)
  const restoring = useRef(false)
  const [isRestoring, setIsRestoring] = useState(false)

  const restoreSession = useCallback(async () => {
    if (restoring.current) return
    restoring.current = true
    setIsRestoring(true)
    dispatch(setInitializing())
    dispatch(setCsrf(null))
    dispatch(baseApi.util.resetApiState())

    try {
      const csrf = await dispatch(
        authApi.endpoints.getCsrf.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      ).unwrap()
      if (!isCsrfConfiguration(csrf)) {
        dispatch(setRecoverableError())
        return
      }
      dispatch(setCsrf(csrf))

      await dispatch(authApi.endpoints.refresh.initiate(undefined)).unwrap()
      await dispatch(
        authApi.endpoints.getCurrentUser.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      ).unwrap()
      dispatch(setAuthenticated())
    } catch (error) {
      if (errorStatus(error) === 401) {
        dispatch(setUnauthenticated())
      } else {
        dispatch(setRecoverableError())
      }
    } finally {
      restoring.current = false
      setIsRestoring(false)
    }
  }, [dispatch])

  const retrySession = useCallback(() => {
    void restoreSession()
  }, [restoreSession])

  useEffect(() => {
    if (started.current) return
    started.current = true
    clearLegacyAuthStorage()
    if (window.location.pathname === '/auth/google/callback') return
    void restoreSession()
  }, [restoreSession])

  return (
    <AuthBootstrapContext.Provider value={{ retrySession, isRestoring }}>
      {children}
    </AuthBootstrapContext.Provider>
  )
}

function AuthBootstrap({ children }: AuthBootstrapProps) {
  if (IS_CLERK_AUTH) {
    return <ClerkAuthBootstrap>{children}</ClerkAuthBootstrap>
  }
  return <KeycloakAuthBootstrap>{children}</KeycloakAuthBootstrap>
}

export default AuthBootstrap
