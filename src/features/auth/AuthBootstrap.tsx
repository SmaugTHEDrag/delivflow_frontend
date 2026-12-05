import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { authApi } from './authApi'
import { AuthBootstrapContext } from './authBootstrapContext'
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

function AuthBootstrap({ children }: AuthBootstrapProps) {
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

export default AuthBootstrap
